import type { GameContent, TowerLevelDefinition } from "../../content/schema.ts";
import {
  getBuildTowerCapability,
  getUpgradeTowerCapability,
  type BuildTowerCommand,
  type UpgradeTowerCommand,
} from "../capabilities.ts";
import type { CommandRejectionReason } from "../commands.ts";
import type { TowerBuiltEvent, TowerUpgradedEvent } from "../events.ts";
import type { GameState, TowerState } from "../types.ts";

export type { BuildTowerCommand, UpgradeTowerCommand } from "../capabilities.ts";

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
  const capability = getBuildTowerCapability(state, command, content);
  if (!capability.enabled) {
    return reject(state, capability.rejectionReason);
  }

  const buildPad = content.map.buildPads.find((pad) => pad.id === command.padId);
  if (buildPad === undefined) {
    throw new Error(`Build Tower capability allowed missing Build Pad "${command.padId}".`);
  }

  const towerDefinition = content.towers[command.towerTypeId];
  if (towerDefinition === undefined) {
    throw new Error(`Build Tower capability allowed missing Tower type "${command.towerTypeId}".`);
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
  const capability = getUpgradeTowerCapability(state, command, content);
  if (!capability.enabled) {
    return reject(state, capability.rejectionReason);
  }

  const tower = state.towers[command.towerId];
  if (tower === undefined) {
    throw new Error(`Upgrade Tower capability allowed missing Tower ${command.towerId}.`);
  }

  const towerDefinition = content.towers[tower.towerTypeId];
  if (towerDefinition === undefined) {
    throw new Error(`Upgrade Tower capability allowed missing Tower type "${tower.towerTypeId}".`);
  }

  const nextLevel = towerDefinition.levels.find((level) => level.level === tower.level + 1);
  if (nextLevel === undefined) {
    throw new Error(`Upgrade Tower capability allowed Tower ${tower.id} above maximum level.`);
  }

  const upgradeCost = nextLevel.upgradeCostFromPreviousLevel;
  if (upgradeCost === null) {
    throw new Error(
      `Tower type "${tower.towerTypeId}" level ${nextLevel.level} has no Upgrade Cost.`,
    );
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
