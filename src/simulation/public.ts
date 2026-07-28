import type { GameContent } from "../content/schema.ts";
import type { ScheduledCommand } from "./commands.ts";
import type { GameEvent } from "./events.ts";
import type { GameState, GameView } from "./types.ts";

export { createGame } from "./createGame.ts";
export {
  getBuildTowerCapability,
  getLifecycleCommandCapability,
  getUpgradeTowerCapability,
} from "./capabilities.ts";
export { createGameView } from "./selectors.ts";
export { stepGame } from "./stepGame.ts";

export type CreateGame = (content: GameContent) => GameState;

export type StepGame = (
  state: GameState,
  commands: readonly ScheduledCommand[],
  content: GameContent,
) => StepResult;

export type CreateGameView = (state: GameState, content: GameContent) => GameView;

export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export interface SimulationApi {
  readonly createGame: CreateGame;
  readonly stepGame: StepGame;
  readonly createGameView: CreateGameView;
}

export type {
  BuildTowerCapability,
  CommandCapability,
  LifecycleCommand,
  UpgradeTowerCapability,
} from "./capabilities.ts";
export type {
  BuildPadId,
  Currency,
  Damage,
  DamageType,
  EnemyTypeId,
  GameContent,
  Health,
  LogicalPixel,
  MapId,
  PathProgressUnit,
  Point,
  Tick,
  TowerLevel,
  TowerTypeId,
  WaveId,
} from "../content/schema.ts";
export type {
  CommandRejectionReason,
  CommandSequence,
  GameCommand,
  ScheduledCommand,
} from "./commands.ts";
export type { GameEvent } from "./events.ts";
export type {
  BuildPadView,
  BuildTowerOptionView,
  EnemyId,
  EnemyState,
  EnemyView,
  EntityId,
  GameState,
  GameStatus,
  GameView,
  TowerId,
  TowerState,
  TowerView,
  UpgradeTowerView,
  WaveActionView,
  WaveRuntimeState,
} from "./types.ts";
