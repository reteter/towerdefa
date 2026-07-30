import type {
  BuildPadId,
  CommandRejectionReason,
  GameCommand,
  GameEvent,
  GameStatus,
  GameView,
  TowerId,
  TowerTypeId,
} from "../simulation/public.ts";

const assertNever = (value: never): never => {
  throw new Error(`Unhandled discriminated union member: ${JSON.stringify(value)}`);
};

const cloneGameCommand = (command: GameCommand): GameCommand => {
  switch (command.type) {
    case "buildTower":
    case "upgradeTower":
    case "startWave":
    case "startNextWave":
      return Object.freeze({ ...command });
    default:
      return assertNever(command);
  }
};

const cloneCommandRejectionReason = (reason: CommandRejectionReason): CommandRejectionReason => {
  switch (reason.type) {
    case "wrongTick":
    case "gameStatusDoesNotAllowCommand":
    case "buildPadNotFound":
    case "buildPadOccupied":
    case "towerTypeNotFound":
    case "towerNotFound":
    case "insufficientCurrency":
    case "maximumTowerLevel":
      return Object.freeze({ ...reason });
    default:
      return assertNever(reason);
  }
};

export const createImmutableGameEventSnapshot = (event: GameEvent): GameEvent => {
  switch (event.type) {
    case "commandRejected":
      return Object.freeze({
        ...event,
        command: cloneGameCommand(event.command),
        reason: cloneCommandRejectionReason(event.reason),
      });
    case "towerAttacked":
      return Object.freeze({
        ...event,
        victimEnemyIds: Object.freeze([...event.victimEnemyIds]),
      });
    case "towerBuilt":
    case "towerUpgraded":
    case "enemySpawned":
    case "enemyDamaged":
    case "enemyDestroyed":
    case "enemyLeaked":
    case "waveStarted":
    case "waveResolved":
    case "intermissionStarted":
    case "intermissionSkipped":
    case "victory":
    case "defeat":
      return Object.freeze({ ...event });
    default:
      return assertNever(event);
  }
};

export const createImmutableGameEventSnapshots = (
  events: readonly GameEvent[],
): readonly GameEvent[] => Object.freeze(events.map(createImmutableGameEventSnapshot));

export type PauseStatus = "active" | "paused";

export type AppActionUnavailableCause =
  | {
      readonly type: "paused";
    }
  | {
      readonly type: "terminal";
      readonly status: "victory" | "defeat";
    }
  | {
      readonly type: "gameStatusDoesNotAllowPause";
      readonly status: GameStatus;
    }
  | {
      readonly type: "notPaused";
    };

export interface AppActionCapability {
  readonly enabled: boolean;
  readonly unavailableCause: AppActionUnavailableCause | null;
  readonly disabledReason: string | null;
}

export interface ApplicationActionCapabilities {
  readonly ordinaryIntent: AppActionCapability;
  readonly selectBuildPad: AppActionCapability;
  readonly pause: AppActionCapability;
  readonly resume: AppActionCapability;
  readonly restartGame: AppActionCapability;
}

const available = (): AppActionCapability =>
  Object.freeze({
    enabled: true,
    unavailableCause: null,
    disabledReason: null,
  });

const unavailable = (
  unavailableCause: AppActionUnavailableCause,
  disabledReason: string,
): AppActionCapability =>
  Object.freeze({
    enabled: false,
    unavailableCause: Object.freeze(unavailableCause),
    disabledReason,
  });

const terminalCapability = (status: "victory" | "defeat"): AppActionCapability =>
  unavailable(
    { type: "terminal", status },
    `Unavailable after ${status === "victory" ? "Victory" : "Defeat"}`,
  );

export const createApplicationActionCapabilities = (
  status: GameStatus,
  pauseStatus: PauseStatus,
): ApplicationActionCapabilities => {
  const terminal = status === "victory" || status === "defeat";
  const ordinaryIntent =
    pauseStatus === "paused"
      ? unavailable({ type: "paused" }, "Unavailable during Pause")
      : terminal
        ? terminalCapability(status)
        : available();
  const pause =
    pauseStatus === "paused"
      ? unavailable({ type: "paused" }, "Unavailable during Pause")
      : terminal
        ? terminalCapability(status)
        : status === "defense" || status === "intermission"
          ? available()
          : unavailable(
              { type: "gameStatusDoesNotAllowPause", status },
              "Available during Defense or Intermission",
            );
  const resume = terminal
    ? terminalCapability(status)
    : pauseStatus === "paused"
      ? available()
      : unavailable({ type: "notPaused" }, "Game is not paused");

  return Object.freeze({
    ordinaryIntent,
    selectBuildPad: ordinaryIntent,
    pause,
    resume,
    restartGame: available(),
  });
};

export type AppIntent =
  | {
      readonly type: "selectBuildPad";
      readonly padId: BuildPadId;
    }
  | {
      readonly type: "buildTower";
      readonly padId: BuildPadId;
      readonly towerTypeId: TowerTypeId;
    }
  | {
      readonly type: "upgradeTower";
      readonly towerId: TowerId;
    }
  | {
      readonly type: "startWave";
    }
  | {
      readonly type: "startNextWave";
    }
  | {
      readonly type: "pause";
    }
  | {
      readonly type: "resume";
    }
  | {
      readonly type: "restartGame";
    };

export interface ApplicationSnapshot {
  readonly game: GameView;
  /** Events generated by the most recent simulation tick, for presentation-only consumers. */
  readonly recentEvents: readonly GameEvent[];
  /** Read view before `recentEvents`; null until the first simulation tick. */
  readonly previousGame: GameView | null;
  readonly pauseStatus: PauseStatus;
  readonly selectedBuildPadId: BuildPadId | null;
  readonly actionCapabilities: ApplicationActionCapabilities;
}

export type ApplicationListener = (snapshot: ApplicationSnapshot) => void;
export type Unsubscribe = () => void;

export interface GameApp {
  getSnapshot(): ApplicationSnapshot;
  dispatch(intent: AppIntent): void;
  subscribe(listener: ApplicationListener): Unsubscribe;
}
