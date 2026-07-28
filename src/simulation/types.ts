import type {
  BuildPadId,
  Currency,
  Damage,
  DamageType,
  EnemyTypeId,
  GameContent,
  Health,
  LogicalPixel,
  PathProgressUnit,
  Point,
  Tick,
  TowerLevel,
  TowerTypeId,
} from "../content/schema.ts";
import type { CommandCapability } from "./capabilities.ts";

export type EntityId = number;
export type TowerId = EntityId;
export type EnemyId = EntityId;

export type GameStatus = "preparation" | "defense" | "intermission" | "victory" | "defeat";

export interface WaveRuntimeState {
  readonly elapsedTicks: Tick;
  readonly nextEntryIndex: number;
  readonly intermissionTicksRemaining: Tick;
}

export interface TowerState {
  readonly id: TowerId;
  readonly padId: BuildPadId;
  readonly towerTypeId: TowerTypeId;
  readonly level: TowerLevel;
  readonly nextAttackTick: Tick;
}

export interface EnemyState {
  readonly id: EnemyId;
  readonly enemyTypeId: EnemyTypeId;
  readonly health: Health;
  readonly pathProgressUnits: PathProgressUnit;
}

export interface GameState {
  readonly tick: Tick;
  readonly status: GameStatus;
  readonly currency: Currency;
  readonly baseHealth: Health;
  readonly nextEntityId: EntityId;
  /** Zero-based index of the current or next Wave in content order. */
  readonly currentWaveIndex: number;
  readonly wave: WaveRuntimeState;
  readonly towers: Readonly<Record<TowerId, TowerState>>;
  readonly enemies: Readonly<Record<EnemyId, EnemyState>>;
}

export interface BuildPadView {
  readonly id: BuildPadId;
  readonly xPixels: LogicalPixel;
  readonly yPixels: LogicalPixel;
  readonly towerId: TowerId | null;
  readonly buildOptions: readonly BuildTowerOptionView[];
}

export interface BuildTowerOptionView {
  readonly towerTypeId: TowerTypeId;
  readonly buildCost: Currency;
  readonly affordable: boolean;
  readonly capability: CommandCapability;
}

export interface UpgradeTowerView {
  readonly upgradeCost: Currency | null;
  readonly affordable: boolean | null;
  readonly maximumLevel: boolean;
  readonly capability: CommandCapability;
}

export interface TowerView {
  readonly id: TowerId;
  readonly padId: BuildPadId;
  readonly towerTypeId: TowerTypeId;
  readonly name: string;
  readonly level: TowerLevel;
  readonly damageType: DamageType;
  readonly damage: Damage;
  readonly attackIntervalTicks: Tick;
  readonly rangePixels: LogicalPixel;
  readonly splashRadiusPixels: LogicalPixel | null;
  readonly nextAttackTick: Tick;
  readonly upgrade: UpgradeTowerView;
}

export interface EnemyView {
  readonly id: EnemyId;
  readonly enemyTypeId: EnemyTypeId;
  readonly name: string;
  readonly health: Health;
  readonly maxHealth: Health;
  readonly pathProgressUnits: PathProgressUnit;
  readonly position: Point;
}

export interface GameView {
  readonly tick: Tick;
  readonly status: GameStatus;
  readonly currency: Currency;
  readonly baseHealth: Health;
  readonly currentWaveIndex: number;
  readonly totalWaveCount: number;
  readonly pendingEnemyCount: number;
  readonly activeEnemyCount: number;
  readonly intermissionTicksRemaining: Tick;
  readonly map: GameContent["map"];
  readonly buildPads: readonly BuildPadView[];
  readonly towers: readonly TowerView[];
  readonly enemies: readonly EnemyView[];
  readonly waveAction: WaveActionView | null;
}

export interface WaveActionView {
  readonly type: "startWave" | "startNextWave";
  readonly capability: CommandCapability;
}
