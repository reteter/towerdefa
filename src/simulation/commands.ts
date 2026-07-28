import type { BuildPadId, Tick, TowerTypeId } from "../content/schema.ts";
import type { GameStatus, TowerId } from "./types.ts";

export type CommandSequence = number;

export type GameCommand =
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
    };

export interface ScheduledCommand {
  readonly tick: Tick;
  readonly sequence: CommandSequence;
  readonly command: GameCommand;
}

export type CommandRejectionReason =
  | {
      readonly type: "wrongTick";
      readonly currentTick: Tick;
      readonly scheduledTick: Tick;
    }
  | {
      readonly type: "gameStatusDoesNotAllowCommand";
      readonly status: GameStatus;
    }
  | {
      readonly type: "buildPadNotFound";
      readonly padId: BuildPadId;
    }
  | {
      readonly type: "buildPadOccupied";
      readonly padId: BuildPadId;
    }
  | {
      readonly type: "towerTypeNotFound";
      readonly towerTypeId: TowerTypeId;
    }
  | {
      readonly type: "towerNotFound";
      readonly towerId: TowerId;
    }
  | {
      readonly type: "insufficientCurrency";
      readonly requiredCurrency: number;
      readonly availableCurrency: number;
    }
  | {
      readonly type: "maximumTowerLevel";
      readonly towerId: TowerId;
    };
