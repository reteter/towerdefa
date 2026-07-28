import type {
  BuildPadDefinition,
  GameContent,
  TowerLevelDefinition,
} from "../../content/schema.ts";
import {
  getPositionAtPathProgress,
  isWithinInclusiveDistance,
  pointToFixedUnits,
} from "../geometry.ts";
import type { EnemyState, GameState, TowerState } from "../types.ts";

const requireBuildPad = (tower: TowerState, content: GameContent): BuildPadDefinition => {
  const buildPad = content.map.buildPads.find(({ id }) => id === tower.padId);

  if (buildPad === undefined) {
    throw new Error(`Tower ${tower.id} references unknown Build Pad ${tower.padId}.`);
  }

  return buildPad;
};

const requireTowerLevel = (tower: TowerState, content: GameContent): TowerLevelDefinition => {
  const towerDefinition = content.towers[tower.towerTypeId];
  const towerLevel = towerDefinition?.levels.find(({ level }) => level === tower.level);

  if (towerLevel === undefined) {
    throw new Error(
      `Tower ${tower.id} references unknown Tower type or level ${tower.towerTypeId}:${tower.level}.`,
    );
  }

  return towerLevel;
};

export const selectTarget = (
  state: GameState,
  tower: TowerState,
  content: GameContent,
): EnemyState | null => {
  const buildPad = requireBuildPad(tower, content);
  const towerLevel = requireTowerLevel(tower, content);
  const towerPosition = pointToFixedUnits(buildPad, content.pathProgressUnitsPerPixel);
  let target: EnemyState | null = null;

  for (const enemy of Object.values(state.enemies)) {
    const enemyPosition = getPositionAtPathProgress(
      content.map.path,
      enemy.pathProgressUnits,
      content.pathProgressUnitsPerPixel,
    );

    if (
      isWithinInclusiveDistance(
        towerPosition,
        enemyPosition,
        towerLevel.rangePixels,
        content.pathProgressUnitsPerPixel,
      ) &&
      (target === null ||
        enemy.pathProgressUnits > target.pathProgressUnits ||
        (enemy.pathProgressUnits === target.pathProgressUnits && enemy.id < target.id))
    ) {
      target = enemy;
    }
  }

  return target;
};
