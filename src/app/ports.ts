import type {
  BuildPadId,
  GameStatus,
  GameView,
  TowerId,
  TowerTypeId,
} from "../simulation/public.ts";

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
