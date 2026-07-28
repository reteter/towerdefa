import type { BuildPadId, GameView, TowerId, TowerTypeId } from "../simulation/public.ts";

export type PauseStatus = "active" | "paused";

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
}

export type ApplicationListener = (snapshot: ApplicationSnapshot) => void;
export type Unsubscribe = () => void;

export interface GameApp {
  getSnapshot(): ApplicationSnapshot;
  dispatch(intent: AppIntent): void;
  subscribe(listener: ApplicationListener): Unsubscribe;
}
