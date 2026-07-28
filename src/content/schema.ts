export type MapId = string;
export type BuildPadId = string;
export type TowerTypeId = string;
export type EnemyTypeId = string;
export type WaveId = string;

export type Tick = number;
export type LogicalPixel = number;
export type PathProgressUnit = number;
export type Currency = number;
export type Health = number;
export type Damage = number;

export type DamageType = "light" | "heavy";
export type TowerLevel = 1 | 2 | 3;

export interface Point {
  readonly xPixels: LogicalPixel;
  readonly yPixels: LogicalPixel;
}

export interface PathDefinition {
  readonly points: readonly Point[];
  readonly lengthPixels: LogicalPixel;
}

export interface BuildPadDefinition extends Point {
  readonly id: BuildPadId;
}

export interface MapDefinition {
  readonly id: MapId;
  readonly widthPixels: LogicalPixel;
  readonly heightPixels: LogicalPixel;
  readonly pathCorridorWidthPixels: LogicalPixel;
  readonly path: PathDefinition;
  readonly buildPads: readonly BuildPadDefinition[];
}

export interface TowerLevelDefinition {
  readonly level: TowerLevel;
  readonly upgradeCostFromPreviousLevel: Currency | null;
  readonly damage: Damage;
  readonly attackIntervalTicks: Tick;
  readonly rangePixels: LogicalPixel;
  readonly splashRadiusPixels: LogicalPixel | null;
}

export interface TowerDefinition {
  readonly id: TowerTypeId;
  readonly name: string;
  readonly roleLabel: string;
  readonly damageType: DamageType;
  readonly buildCost: Currency;
  readonly levels: readonly TowerLevelDefinition[];
}

export interface EnemyDefinition {
  readonly id: EnemyTypeId;
  readonly name: string;
  readonly maxHealth: Health;
  readonly speedPixelsPerSecond: LogicalPixel;
  readonly reward: Currency;
  readonly leakDamage: Damage;
  readonly lightDamageArmor: Damage;
}

export interface WaveEntry {
  readonly spawnTick: Tick;
  readonly enemyTypeId: EnemyTypeId;
}

export interface WaveDefinition {
  readonly id: WaveId;
  readonly entries: readonly WaveEntry[];
}

export interface EconomyDefinition {
  readonly startingCurrency: Currency;
  readonly startingBaseHealth: Health;
}

export interface GameContent {
  readonly tickRate: 20;
  readonly pathProgressUnitsPerPixel: 20;
  readonly map: MapDefinition;
  readonly towers: Readonly<Record<TowerTypeId, TowerDefinition>>;
  readonly enemies: Readonly<Record<EnemyTypeId, EnemyDefinition>>;
  readonly waves: readonly WaveDefinition[];
  readonly economy: EconomyDefinition;
}
