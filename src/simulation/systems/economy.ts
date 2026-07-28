import type { GameContent, TowerLevelDefinition } from "../../content/schema.ts";
import type { CommandRejectionReason, GameCommand } from "../commands.ts";
import type { TowerBuiltEvent, TowerUpgradedEvent } from "../events.ts";
import type { GameState, TowerState } from "../types.ts";

export type BuildTowerCommand = Extract<GameCommand, { readonly type: "buildTower" }>;
export type UpgradeTowerCommand = Extract<GameCommand, { readonly type: "upgradeTower" }>;
export type EconomyEvent = TowerBuiltEvent | TowerUpgradedEvent;

export type EconomyOperationResult =
  | {
      readonly type: "applied";
      readonly state: GameState;
      readonly event: EconomyEvent;
    }
  | {
      readonly type: "rejected";
      readonly state: GameState;
      readonly reason: CommandRejectionReason;
    };

const canModifyTowers = (state: GameState): boolean =>
  state.status === "preparation" || state.status === "defense" || state.status === "intermission";

const reject = (state: GameState, reason: CommandRejectionReason): EconomyOperationResult => ({
  type: "rejected",
  state,
  reason,
});

const getInitialLevel = (
  towerTypeId: string,
  levels: readonly TowerLevelDefinition[],
): TowerLevelDefinition => {
  const initialLevel = levels.find((level) => level.level === 1);
  if (initialLevel === undefined) {
    throw new Error(`Tower type "${towerTypeId}" has no level 1 definition.`);
  }

  return initialLevel;
};

export const applyBuildTower = (
  state: GameState,
  command: BuildTowerCommand,
  content: GameContent,
): EconomyOperationResult => {
  if (!canModifyTowers(state)) {
    return reject(state, {
      type: "gameStatusDoesNotAllowCommand",
      status: state.status,
    });
  }

  const buildPad = content.map.buildPads.find((pad) => pad.id === command.padId);
  if (buildPad === undefined) {
    return reject(state, {
      type: "buildPadNotFound",
      padId: command.padId,
    });
  }

  const buildPadIsOccupied = Object.values(state.towers).some(
    (tower) => tower.padId === command.padId,
  );
  if (buildPadIsOccupied) {
    return reject(state, {
      type: "buildPadOccupied",
      padId: command.padId,
    });
  }

  const towerDefinition = content.towers[command.towerTypeId];
  if (towerDefinition === undefined) {
    return reject(state, {
      type: "towerTypeNotFound",
      towerTypeId: command.towerTypeId,
    });
  }

  if (state.currency < towerDefinition.buildCost) {
    return reject(state, {
      type: "insufficientCurrency",
      requiredCurrency: towerDefinition.buildCost,
      availableCurrency: state.currency,
    });
  }

  const initialLevel = getInitialLevel(towerDefinition.id, towerDefinition.levels);
  const tower: TowerState = {
    id: state.nextEntityId,
    padId: buildPad.id,
    towerTypeId: towerDefinition.id,
    level: initialLevel.level,
    nextAttackTick: state.tick,
  };
  const currencyAfter = state.currency - towerDefinition.buildCost;
  const nextState: GameState = {
    ...state,
    currency: currencyAfter,
    nextEntityId: state.nextEntityId + 1,
    towers: {
      ...state.towers,
      [tower.id]: tower,
    },
  };

  return {
    type: "applied",
    state: nextState,
    event: {
      type: "towerBuilt",
      tick: state.tick,
      towerId: tower.id,
      padId: tower.padId,
      towerTypeId: tower.towerTypeId,
      currencyAfter,
    },
  };
};

export const applyUpgradeTower = (
  state: GameState,
  command: UpgradeTowerCommand,
  content: GameContent,
): EconomyOperationResult => {
  if (!canModifyTowers(state)) {
    return reject(state, {
      type: "gameStatusDoesNotAllowCommand",
      status: state.status,
    });
  }

  const tower = state.towers[command.towerId];
  if (tower === undefined) {
    return reject(state, {
      type: "towerNotFound",
      towerId: command.towerId,
    });
  }

  const towerDefinition = content.towers[tower.towerTypeId];
  if (towerDefinition === undefined) {
    return reject(state, {
      type: "towerTypeNotFound",
      towerTypeId: tower.towerTypeId,
    });
  }

  const nextLevel = towerDefinition.levels.find((level) => level.level === tower.level + 1);
  if (nextLevel === undefined) {
    return reject(state, {
      type: "maximumTowerLevel",
      towerId: tower.id,
    });
  }

  const upgradeCost = nextLevel.upgradeCostFromPreviousLevel;
  if (upgradeCost === null) {
    throw new Error(
      `Tower type "${tower.towerTypeId}" level ${nextLevel.level} has no Upgrade Cost.`,
    );
  }

  if (state.currency < upgradeCost) {
    return reject(state, {
      type: "insufficientCurrency",
      requiredCurrency: upgradeCost,
      availableCurrency: state.currency,
    });
  }

  const upgradedTower: TowerState = {
    ...tower,
    level: nextLevel.level,
  };
  const currencyAfter = state.currency - upgradeCost;
  const nextState: GameState = {
    ...state,
    currency: currencyAfter,
    towers: {
      ...state.towers,
      [tower.id]: upgradedTower,
    },
  };

  return {
    type: "applied",
    state: nextState,
    event: {
      type: "towerUpgraded",
      tick: state.tick,
      towerId: tower.id,
      fromLevel: tower.level,
      toLevel: upgradedTower.level,
      currencyAfter,
    },
  };
};
