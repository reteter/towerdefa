import type {
  BuildPadId,
  Currency,
  Damage,
  DamageType,
  EnemyTypeId,
  Health,
  Tick,
  TowerLevel,
  TowerTypeId,
} from "../content/schema.ts";
import type { CommandRejectionReason, CommandSequence, GameCommand } from "./commands.ts";
import type { EnemyId, TowerId } from "./types.ts";

interface TickEvent {
  readonly tick: Tick;
}

export interface CommandRejectedEvent extends TickEvent {
  readonly type: "commandRejected";
  readonly sequence: CommandSequence;
  readonly command: GameCommand;
  readonly reason: CommandRejectionReason;
}

export interface TowerBuiltEvent extends TickEvent {
  readonly type: "towerBuilt";
  readonly towerId: TowerId;
  readonly padId: BuildPadId;
  readonly towerTypeId: TowerTypeId;
  readonly currencyAfter: Currency;
}

export interface TowerUpgradedEvent extends TickEvent {
  readonly type: "towerUpgraded";
  readonly towerId: TowerId;
  readonly fromLevel: TowerLevel;
  readonly toLevel: TowerLevel;
  readonly currencyAfter: Currency;
}

export interface EnemySpawnedEvent extends TickEvent {
  readonly type: "enemySpawned";
  readonly enemyId: EnemyId;
  readonly enemyTypeId: EnemyTypeId;
  readonly waveIndex: number;
  readonly entryIndex: number;
}

export interface TowerAttackedEvent extends TickEvent {
  readonly type: "towerAttacked";
  readonly towerId: TowerId;
  readonly targetEnemyId: EnemyId;
  readonly damageType: DamageType;
  readonly victimEnemyIds: readonly EnemyId[];
}

export interface EnemyDamagedEvent extends TickEvent {
  readonly type: "enemyDamaged";
  readonly enemyId: EnemyId;
  readonly towerId: TowerId;
  readonly damageType: DamageType;
  readonly damageApplied: Damage;
  readonly healthAfter: Health;
}

export interface EnemyDestroyedEvent extends TickEvent {
  readonly type: "enemyDestroyed";
  readonly enemyId: EnemyId;
  readonly towerId: TowerId;
  readonly reward: Currency;
  readonly currencyAfter: Currency;
}

export interface EnemyLeakedEvent extends TickEvent {
  readonly type: "enemyLeaked";
  readonly enemyId: EnemyId;
  readonly leakDamage: Damage;
  readonly baseHealthAfter: Health;
}

export interface WaveStartedEvent extends TickEvent {
  readonly type: "waveStarted";
  readonly waveIndex: number;
}

export interface WaveResolvedEvent extends TickEvent {
  readonly type: "waveResolved";
  readonly waveIndex: number;
}

export interface IntermissionStartedEvent extends TickEvent {
  readonly type: "intermissionStarted";
  readonly nextWaveIndex: number;
  readonly ticksRemaining: Tick;
}

export interface IntermissionSkippedEvent extends TickEvent {
  readonly type: "intermissionSkipped";
  readonly nextWaveIndex: number;
}

export interface VictoryEvent extends TickEvent {
  readonly type: "victory";
  readonly baseHealth: Health;
}

export interface DefeatEvent extends TickEvent {
  readonly type: "defeat";
}

export type GameEvent =
  | CommandRejectedEvent
  | TowerBuiltEvent
  | TowerUpgradedEvent
  | EnemySpawnedEvent
  | TowerAttackedEvent
  | EnemyDamagedEvent
  | EnemyDestroyedEvent
  | EnemyLeakedEvent
  | WaveStartedEvent
  | WaveResolvedEvent
  | IntermissionStartedEvent
  | IntermissionSkippedEvent
  | VictoryEvent
  | DefeatEvent;
