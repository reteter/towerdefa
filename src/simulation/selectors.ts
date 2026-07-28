import type { GameContent, Point, TowerLevelDefinition } from "../content/schema.ts";
import {
  fixedUnitsToPixels,
  getPositionAtPathProgress,
  type FixedPoint,
} from "./geometry.ts";
import { getPendingEnemyCount } from "./systems/waves.ts";
import type {
  BuildPadView,
  EnemyState,
  EnemyView,
  GameState,
  GameView,
  TowerState,
  TowerView,
} from "./types.ts";

const requireTowerDefinition = (tower: TowerState, content: GameContent) => {
  const definition = content.towers[tower.towerTypeId];

  if (definition === undefined) {
    throw new Error(`Tower ${tower.id} references missing Tower type "${tower.towerTypeId}".`);
  }

  return definition;
};

const requireTowerLevel = (
  tower: TowerState,
  levels: readonly TowerLevelDefinition[],
): TowerLevelDefinition => {
  const level = levels.find((candidate) => candidate.level === tower.level);

  if (level === undefined) {
    throw new Error(
      `Tower ${tower.id} references missing Tower Level ${tower.level} for type "${tower.towerTypeId}".`,
    );
  }

  return level;
};

const createTowerView = (tower: TowerState, content: GameContent): TowerView => {
  const definition = requireTowerDefinition(tower, content);
  const level = requireTowerLevel(tower, definition.levels);

  return Object.freeze({
    id: tower.id,
    padId: tower.padId,
    towerTypeId: tower.towerTypeId,
    name: definition.name,
    level: tower.level,
    damageType: definition.damageType,
    damage: level.damage,
    attackIntervalTicks: level.attackIntervalTicks,
    rangePixels: level.rangePixels,
    splashRadiusPixels: level.splashRadiusPixels,
    nextAttackTick: tower.nextAttackTick,
  });
};

const fixedPointToPixels = (point: FixedPoint, content: GameContent): Point =>
  Object.freeze({
    xPixels: fixedUnitsToPixels(point.xUnits, content.pathProgressUnitsPerPixel),
    yPixels: fixedUnitsToPixels(point.yUnits, content.pathProgressUnitsPerPixel),
  });

const createEnemyView = (enemy: EnemyState, content: GameContent): EnemyView => {
  const definition = content.enemies[enemy.enemyTypeId];

  if (definition === undefined) {
    throw new Error(`Enemy ${enemy.id} references missing Enemy type "${enemy.enemyTypeId}".`);
  }

  const fixedPosition = getPositionAtPathProgress(
    content.map.path,
    enemy.pathProgressUnits,
    content.pathProgressUnitsPerPixel,
  );

  return Object.freeze({
    id: enemy.id,
    enemyTypeId: enemy.enemyTypeId,
    name: definition.name,
    health: enemy.health,
    maxHealth: definition.maxHealth,
    pathProgressUnits: enemy.pathProgressUnits,
    position: fixedPointToPixels(fixedPosition, content),
  });
};

export const createGameView = (state: GameState, content: GameContent): GameView => {
  const towersByPadId = new Map(
    Object.values(state.towers).map((tower) => [tower.padId, tower] as const),
  );
  const buildPads = Object.freeze(
    content.map.buildPads.map(
      (pad): BuildPadView =>
        Object.freeze({
          id: pad.id,
          xPixels: pad.xPixels,
          yPixels: pad.yPixels,
          towerId: towersByPadId.get(pad.id)?.id ?? null,
        }),
    ),
  );
  const towers = Object.freeze(
    content.map.buildPads.flatMap((pad) => {
      const tower = towersByPadId.get(pad.id);

      return tower === undefined ? [] : [createTowerView(tower, content)];
    }),
  );
  const enemies = Object.freeze(
    Object.values(state.enemies)
      .sort((left, right) => left.id - right.id)
      .map((enemy) => createEnemyView(enemy, content)),
  );

  return Object.freeze({
    tick: state.tick,
    status: state.status,
    currency: state.currency,
    baseHealth: state.baseHealth,
    currentWaveIndex: state.currentWaveIndex,
    totalWaveCount: content.waves.length,
    pendingEnemyCount: getPendingEnemyCount(state, content),
    activeEnemyCount: enemies.length,
    intermissionTicksRemaining: state.wave.intermissionTicksRemaining,
    map: content.map,
    buildPads,
    towers,
    enemies,
  });
};
