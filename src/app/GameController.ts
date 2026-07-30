import type { GameContent, GameCommand, SimulationApi } from "../simulation/public.ts";
import type { FrameScheduler, TimeSource } from "./FixedStepClock.ts";
import { GameRuntime } from "./GameRuntime.ts";
import type {
  AppIntent,
  ApplicationListener,
  ApplicationSnapshot,
  GameApp,
  Unsubscribe,
} from "./ports.ts";
import { createApplicationActionCapabilities, createImmutableGameEventSnapshots } from "./ports.ts";

export interface GameControllerOptions {
  readonly content: GameContent;
  readonly simulation: SimulationApi;
  readonly timeSource: TimeSource;
  readonly scheduler: FrameScheduler;
  readonly maximumAccumulatedMilliseconds?: number;
}

export class GameController implements GameApp {
  private readonly content: GameContent;
  private readonly simulation: SimulationApi;
  private readonly runtime: GameRuntime;
  private readonly listeners = new Set<ApplicationListener>();
  private readonly unsubscribeFromRuntime: Unsubscribe;
  private selectedBuildPadId: ApplicationSnapshot["selectedBuildPadId"] = null;
  private currentGame: ApplicationSnapshot["game"];
  private previousGame: ApplicationSnapshot["previousGame"] = null;

  constructor(options: GameControllerOptions) {
    this.content = options.content;
    this.simulation = options.simulation;
    this.runtime = new GameRuntime({
      content: this.content,
      simulation: this.simulation,
      timeSource: options.timeSource,
      scheduler: options.scheduler,
      ...(options.maximumAccumulatedMilliseconds === undefined
        ? {}
        : {
            maximumAccumulatedMilliseconds: options.maximumAccumulatedMilliseconds,
          }),
    });
    this.currentGame = this.simulation.createGameView(this.runtime.getState(), this.content);
    this.unsubscribeFromRuntime = this.runtime.subscribe(() => {
      const nextGame = this.simulation.createGameView(this.runtime.getState(), this.content);
      if (nextGame.tick !== this.currentGame.tick || nextGame.status !== this.currentGame.status) {
        this.previousGame = this.runtime.getRecentEvents().length === 0 ? null : this.currentGame;
        this.currentGame = nextGame;
      }
      this.notifyListeners();
    });
  }

  getSnapshot(): ApplicationSnapshot {
    const pauseStatus = this.runtime.getPauseStatus();
    const state = this.runtime.getState();

    return {
      game: this.currentGame,
      recentEvents: createImmutableGameEventSnapshots(this.runtime.getRecentEvents()),
      previousGame: this.previousGame,
      pauseStatus,
      selectedBuildPadId: this.selectedBuildPadId,
      actionCapabilities: createApplicationActionCapabilities(state.status, pauseStatus),
    };
  }

  dispatch(intent: AppIntent): void {
    if (intent.type === "restartGame") {
      this.selectedBuildPadId = null;
      this.runtime.restart();
      return;
    }

    if (intent.type === "resume") {
      this.runtime.resume();
      return;
    }

    if (!this.allowsOrdinaryIntent()) {
      return;
    }

    switch (intent.type) {
      case "selectBuildPad":
        if (
          this.content.map.buildPads.some((buildPad) => buildPad.id === intent.padId) &&
          this.selectedBuildPadId !== intent.padId
        ) {
          this.selectedBuildPadId = intent.padId;
          this.notifyListeners();
        }
        return;
      case "buildTower":
      case "upgradeTower":
      case "startWave":
      case "startNextWave":
        this.runtime.enqueueCommand(this.toGameCommand(intent));
        return;
      case "pause":
        this.runtime.pause();
        return;
    }
  }

  subscribe(listener: ApplicationListener): Unsubscribe {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  start(): void {
    this.runtime.start();
  }

  advanceTicks(count: number): number {
    return this.runtime.advanceTicks(count);
  }

  handleVisibilityChange(hidden: boolean): boolean {
    return this.runtime.handleVisibilityChange(hidden);
  }

  destroy(): void {
    this.unsubscribeFromRuntime();
    this.runtime.destroy();
    this.listeners.clear();
  }

  private allowsOrdinaryIntent(): boolean {
    return this.getSnapshot().actionCapabilities.ordinaryIntent.enabled;
  }

  private toGameCommand(
    intent: Extract<
      AppIntent,
      { readonly type: "buildTower" | "upgradeTower" | "startWave" | "startNextWave" }
    >,
  ): GameCommand {
    switch (intent.type) {
      case "buildTower":
        return {
          type: "buildTower",
          padId: intent.padId,
          towerTypeId: intent.towerTypeId,
        };
      case "upgradeTower":
        return {
          type: "upgradeTower",
          towerId: intent.towerId,
        };
      case "startWave":
        return { type: "startWave" };
      case "startNextWave":
        return { type: "startNextWave" };
    }
  }

  private notifyListeners(): void {
    const snapshot = this.getSnapshot();

    for (const listener of [...this.listeners]) {
      listener(snapshot);
    }
  }
}
