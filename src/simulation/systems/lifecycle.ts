import type { GameContent } from "../../content/schema.ts";
import type { ScheduledCommand } from "../commands.ts";
import type { GameEvent } from "../events.ts";
import type { GameState } from "../types.ts";
import { isCurrentWaveResolved } from "./waves.ts";

export const INTERMISSION_TICKS = 240;

export interface LifecycleCommandResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  readonly skippedIntermission: boolean;
}

export interface LifecycleEvaluationResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  readonly startedIntermission: boolean;
  readonly startedWaveAfterSpawnPhase: boolean;
}

const rejectCommand = (
  state: GameState,
  scheduledCommand: ScheduledCommand,
): LifecycleCommandResult => ({
  state,
  events: [
    {
      type: "commandRejected",
      tick: state.tick,
      sequence: scheduledCommand.sequence,
      command: scheduledCommand.command,
      reason:
        scheduledCommand.tick === state.tick
          ? {
              type: "gameStatusDoesNotAllowCommand",
              status: state.status,
            }
          : {
              type: "wrongTick",
              currentTick: state.tick,
              scheduledTick: scheduledCommand.tick,
            },
    },
  ],
  skippedIntermission: false,
});

export const applyLifecycleCommand = (
  state: GameState,
  scheduledCommand: ScheduledCommand,
): LifecycleCommandResult | null => {
  if (
    scheduledCommand.command.type !== "startWave" &&
    scheduledCommand.command.type !== "startNextWave"
  ) {
    return null;
  }

  if (scheduledCommand.tick !== state.tick) {
    return rejectCommand(state, scheduledCommand);
  }

  if (scheduledCommand.command.type === "startNextWave") {
    if (state.status !== "intermission") {
      return rejectCommand(state, scheduledCommand);
    }

    return {
      state: {
        ...state,
        wave: {
          ...state.wave,
          intermissionTicksRemaining: 0,
        },
      },
      events: [
        {
          type: "intermissionSkipped",
          tick: state.tick,
          nextWaveIndex: state.currentWaveIndex,
        },
      ],
      skippedIntermission: true,
    };
  }

  if (state.status !== "preparation") {
    return rejectCommand(state, scheduledCommand);
  }

  return {
    state: {
      ...state,
      status: "defense",
      wave: {
        elapsedTicks: 0,
        nextEntryIndex: 0,
        intermissionTicksRemaining: 0,
      },
    },
    events: [
      {
        type: "waveStarted",
        tick: state.tick,
        waveIndex: state.currentWaveIndex,
      },
    ],
    skippedIntermission: false,
  };
};

export const evaluateLifecycle = (
  state: GameState,
  content: GameContent,
  skippedIntermissionThisTick: boolean,
): LifecycleEvaluationResult => {
  if (state.baseHealth === 0) {
    return {
      state: {
        ...state,
        status: "defeat",
      },
      events: [
        {
          type: "defeat",
          tick: state.tick,
        },
      ],
      startedIntermission: false,
      startedWaveAfterSpawnPhase: false,
    };
  }

  if (state.status === "defense" && isCurrentWaveResolved(state, content)) {
    const waveResolvedEvent: GameEvent = {
      type: "waveResolved",
      tick: state.tick,
      waveIndex: state.currentWaveIndex,
    };
    const isFinalWave = state.currentWaveIndex === content.waves.length - 1;

    if (isFinalWave) {
      return {
        state: {
          ...state,
          status: "victory",
        },
        events: [
          waveResolvedEvent,
          {
            type: "victory",
            tick: state.tick,
            baseHealth: state.baseHealth,
          },
        ],
        startedIntermission: false,
        startedWaveAfterSpawnPhase: false,
      };
    }

    const nextWaveIndex = state.currentWaveIndex + 1;

    return {
      state: {
        ...state,
        status: "intermission",
        currentWaveIndex: nextWaveIndex,
        wave: {
          elapsedTicks: 0,
          nextEntryIndex: 0,
          intermissionTicksRemaining: INTERMISSION_TICKS,
        },
      },
      events: [
        waveResolvedEvent,
        {
          type: "intermissionStarted",
          tick: state.tick,
          nextWaveIndex,
          ticksRemaining: INTERMISSION_TICKS,
        },
      ],
      startedIntermission: true,
      startedWaveAfterSpawnPhase: false,
    };
  }

  if (
    state.status === "intermission" &&
    state.wave.intermissionTicksRemaining === 0 &&
    !skippedIntermissionThisTick
  ) {
    return {
      state: {
        ...state,
        status: "defense",
      },
      events: [
        {
          type: "waveStarted",
          tick: state.tick,
          waveIndex: state.currentWaveIndex,
        },
      ],
      startedIntermission: false,
      startedWaveAfterSpawnPhase: true,
    };
  }

  return {
    state,
    events: [],
    startedIntermission: false,
    startedWaveAfterSpawnPhase: false,
  };
};
