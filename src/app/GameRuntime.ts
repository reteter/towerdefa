import { FixedStepClock, type FrameScheduler, type TimeSource } from "./FixedStepClock.ts";
import type {
  CreateGame,
  GameCommand,
  GameContent,
  GameEvent,
  GameState,
  ScheduledCommand,
  StepGame,
} from "../simulation/public.ts";
import {
  createApplicationActionCapabilities,
  type PauseStatus,
  type Unsubscribe,
} from "./ports.ts";

export interface RuntimeSimulationAdapter {
  readonly createGame: CreateGame;
  readonly stepGame: StepGame;
}

export interface GameRuntimeOptions {
  readonly content: GameContent;
  readonly simulation: RuntimeSimulationAdapter;
  readonly timeSource: TimeSource;
  readonly scheduler: FrameScheduler;
  readonly maximumAccumulatedMilliseconds?: number;
}

export type RuntimeListener = () => void;

export class GameRuntime {
  private readonly content: GameContent;
  private readonly simulation: RuntimeSimulationAdapter;
  private readonly clock: FixedStepClock;
  private state: GameState;
  private pauseStatus: PauseStatus = "active";
  private queuedCommands: ScheduledCommand[] = [];
  private nextCommandSequence = 0;
  private recentEvents: readonly GameEvent[] = [];
  private readonly listeners = new Set<RuntimeListener>();
  private started = false;

  constructor(options: GameRuntimeOptions) {
    this.content = options.content;
    this.simulation = options.simulation;
    this.state = this.simulation.createGame(this.content);
    this.clock = new FixedStepClock({
      timeSource: options.timeSource,
      scheduler: options.scheduler,
      onStep: () => {
        this.stepOnce();
      },
      stepMilliseconds: 1_000 / this.content.tickRate,
      ...(options.maximumAccumulatedMilliseconds === undefined
        ? {}
        : {
            maximumAccumulatedMilliseconds: options.maximumAccumulatedMilliseconds,
          }),
    });
  }

  getState(): GameState {
    return this.state;
  }

  getPauseStatus(): PauseStatus {
    return this.pauseStatus;
  }

  getRecentEvents(): readonly GameEvent[] {
    return this.recentEvents;
  }

  start(): void {
    this.started = true;

    if (this.pauseStatus === "active" && !this.isTerminal()) {
      this.clock.start();
    }
  }

  destroy(): void {
    this.started = false;
    this.clock.stop();
    this.listeners.clear();
  }

  subscribe(listener: RuntimeListener): Unsubscribe {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  enqueueCommand(command: GameCommand): boolean {
    if (!this.getActionCapabilities().ordinaryIntent.enabled) {
      return false;
    }

    this.queuedCommands.push({
      tick: this.state.tick,
      sequence: this.nextCommandSequence,
      command,
    });
    this.nextCommandSequence += 1;

    return true;
  }

  advanceTicks(count: number): number {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new Error("Tick count must be a non-negative safe integer.");
    }

    if (this.pauseStatus === "paused" || this.isTerminal()) {
      return 0;
    }

    this.clock.reset();
    let advanced = 0;

    while (advanced < count && this.pauseStatus === "active" && !this.isTerminal()) {
      this.stepOnce();
      advanced += 1;
    }

    this.clock.reset();

    return advanced;
  }

  pause(): boolean {
    if (!this.getActionCapabilities().pause.enabled) {
      return false;
    }

    this.pauseStatus = "paused";
    this.clock.stop();
    this.notifyListeners();

    return true;
  }

  resume(): boolean {
    if (!this.getActionCapabilities().resume.enabled) {
      return false;
    }

    this.pauseStatus = "active";

    if (this.started) {
      this.clock.start();
    }

    this.notifyListeners();

    return true;
  }

  handleVisibilityChange(hidden: boolean): boolean {
    return hidden ? this.pause() : false;
  }

  restart(): void {
    this.clock.stop();
    this.state = this.simulation.createGame(this.content);
    this.pauseStatus = "active";
    this.queuedCommands = [];
    this.nextCommandSequence = 0;
    this.recentEvents = [];
    this.clock.reset();

    if (this.started) {
      this.clock.start();
    }

    this.notifyListeners();
  }

  private stepOnce(): void {
    if (this.pauseStatus === "paused" || this.isTerminal()) {
      return;
    }

    const currentTick = this.state.tick;
    const commands = this.queuedCommands.filter((command) => command.tick === currentTick);
    this.queuedCommands = this.queuedCommands.filter((command) => command.tick !== currentTick);
    const result = this.simulation.stepGame(this.state, commands, this.content);
    this.state = result.state;
    this.recentEvents = result.events;

    if (this.isTerminal()) {
      this.clock.stop();
    }

    this.notifyListeners();
  }

  private isTerminal(): boolean {
    return this.state.status === "victory" || this.state.status === "defeat";
  }

  private getActionCapabilities() {
    return createApplicationActionCapabilities(this.state.status, this.pauseStatus);
  }

  private notifyListeners(): void {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}
