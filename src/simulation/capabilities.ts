import type { GameContent } from "../content/schema.ts";
import type { CommandRejectionReason, GameCommand } from "./commands.ts";
import type { GameState } from "./types.ts";

export type BuildTowerCommand = Extract<GameCommand, { readonly type: "buildTower" }>;
export type UpgradeTowerCommand = Extract<GameCommand, { readonly type: "upgradeTower" }>;
export type LifecycleCommand = Extract<
  GameCommand,
  { readonly type: "startWave" | "startNextWave" }
>;

export type CommandCapability =
  | {
      readonly enabled: true;
      readonly rejectionReason: null;
    }
  | {
      readonly enabled: false;
      readonly rejectionReason: CommandRejectionReason;
    };

export type BuildTowerCapability = CommandCapability & {
  readonly buildCost: number | null;
  readonly affordable: boolean | null;
};

export type UpgradeTowerCapability = CommandCapability & {
  readonly upgradeCost: number | null;
  readonly affordable: boolean | null;
  readonly maximumLevel: boolean | null;
};

const canModifyTowers = (state: GameState): boolean =>
  state.status === "preparation" || state.status === "defense" || state.status === "intermission";

const commandCapability = (rejectionReason: CommandRejectionReason | null): CommandCapability =>
  rejectionReason === null
    ? Object.freeze({ enabled: true, rejectionReason: null })
    : Object.freeze({
        enabled: false,
        rejectionReason: Object.freeze(rejectionReason),
      });

export const getBuildTowerCapability = (
  state: GameState,
  command: BuildTowerCommand,
  content: GameContent,
): BuildTowerCapability => {
  const towerDefinition = content.towers[command.towerTypeId];
  const buildCost = towerDefinition?.buildCost ?? null;
  const affordable = buildCost === null ? null : state.currency >= buildCost;
  let rejectionReason: CommandRejectionReason | null = null;

  if (!canModifyTowers(state)) {
    rejectionReason = {
      type: "gameStatusDoesNotAllowCommand",
      status: state.status,
    };
  } else if (!content.map.buildPads.some((pad) => pad.id === command.padId)) {
    rejectionReason = {
      type: "buildPadNotFound",
      padId: command.padId,
    };
  } else if (Object.values(state.towers).some((tower) => tower.padId === command.padId)) {
    rejectionReason = {
      type: "buildPadOccupied",
      padId: command.padId,
    };
  } else if (towerDefinition === undefined) {
    rejectionReason = {
      type: "towerTypeNotFound",
      towerTypeId: command.towerTypeId,
    };
  } else if (!affordable) {
    rejectionReason = {
      type: "insufficientCurrency",
      requiredCurrency: towerDefinition.buildCost,
      availableCurrency: state.currency,
    };
  }

  return Object.freeze({
    ...commandCapability(rejectionReason),
    buildCost,
    affordable,
  });
};

export const getUpgradeTowerCapability = (
  state: GameState,
  command: UpgradeTowerCommand,
  content: GameContent,
): UpgradeTowerCapability => {
  const tower = state.towers[command.towerId];
  const towerDefinition = tower === undefined ? undefined : content.towers[tower.towerTypeId];
  const nextLevel = towerDefinition?.levels.find(
    (level) => level.level === (tower?.level ?? 0) + 1,
  );
  const maximumLevel = towerDefinition === undefined ? null : nextLevel === undefined;
  const upgradeCost = nextLevel?.upgradeCostFromPreviousLevel ?? null;
  const affordable = upgradeCost === null ? null : state.currency >= upgradeCost;
  let rejectionReason: CommandRejectionReason | null = null;

  if (!canModifyTowers(state)) {
    rejectionReason = {
      type: "gameStatusDoesNotAllowCommand",
      status: state.status,
    };
  } else if (tower === undefined) {
    rejectionReason = {
      type: "towerNotFound",
      towerId: command.towerId,
    };
  } else if (towerDefinition === undefined) {
    rejectionReason = {
      type: "towerTypeNotFound",
      towerTypeId: tower.towerTypeId,
    };
  } else if (nextLevel === undefined) {
    rejectionReason = {
      type: "maximumTowerLevel",
      towerId: tower.id,
    };
  } else if (upgradeCost === null) {
    throw new Error(
      `Tower type "${tower.towerTypeId}" level ${nextLevel.level} has no Upgrade Cost.`,
    );
  } else if (!affordable) {
    rejectionReason = {
      type: "insufficientCurrency",
      requiredCurrency: upgradeCost,
      availableCurrency: state.currency,
    };
  }

  return Object.freeze({
    ...commandCapability(rejectionReason),
    upgradeCost,
    affordable,
    maximumLevel,
  });
};

export const getLifecycleCommandCapability = (
  state: GameState,
  command: LifecycleCommand,
): CommandCapability => {
  const enabled =
    command.type === "startWave" ? state.status === "preparation" : state.status === "intermission";

  return commandCapability(
    enabled
      ? null
      : {
          type: "gameStatusDoesNotAllowCommand",
          status: state.status,
        },
  );
};
