import type { Point } from "../content/schema.ts";
import type { GameEvent, GameView } from "../simulation/public.ts";

export interface AttackEffect {
  readonly origin: Point;
  readonly target: Point;
  readonly expiresAtMilliseconds: number;
}

export const ATTACK_EFFECT_DURATION_MILLISECONDS = 120;

export const isAttackEffectActive = (effect: AttackEffect, nowMilliseconds: number): boolean =>
  nowMilliseconds < effect.expiresAtMilliseconds;

const findTowerOrigin = (game: GameView, towerId: number): Point | null => {
  const tower = game.towers.find((candidate) => candidate.id === towerId);
  const pad =
    tower === undefined
      ? undefined
      : game.buildPads.find((candidate) => candidate.id === tower.padId);

  return pad === undefined ? null : Object.freeze({ xPixels: pad.xPixels, yPixels: pad.yPixels });
};

const findEnemyPosition = (game: GameView, enemyId: number): Point | null => {
  const enemy = game.enemies.find((candidate) => candidate.id === enemyId);

  return enemy === undefined
    ? null
    : Object.freeze({ xPixels: enemy.position.xPixels, yPixels: enemy.position.yPixels });
};

const findSameTickSpawnPosition = (
  events: readonly GameEvent[],
  enemyId: number,
  tick: number,
  game: GameView,
): Point | null => {
  const spawned = events.some(
    (event) => event.type === "enemySpawned" && event.enemyId === enemyId && event.tick === tick,
  );
  const spawnPoint = game.map.path.points[0];

  return !spawned || spawnPoint === undefined
    ? null
    : Object.freeze({ xPixels: spawnPoint.xPixels, yPixels: spawnPoint.yPixels });
};

export const createAttackEffects = (
  events: readonly GameEvent[],
  previousGame: GameView | null,
  currentGame: GameView,
  nowMilliseconds: number,
  durationMilliseconds = ATTACK_EFFECT_DURATION_MILLISECONDS,
): readonly AttackEffect[] =>
  Object.freeze(
    events.flatMap((event) => {
      if (event.type !== "towerAttacked") {
        return [];
      }
      const sourceGame = previousGame ?? currentGame;
      const origin =
        findTowerOrigin(sourceGame, event.towerId) ?? findTowerOrigin(currentGame, event.towerId);
      const target =
        (previousGame === null ? null : findEnemyPosition(previousGame, event.targetEnemyId)) ??
        findEnemyPosition(currentGame, event.targetEnemyId) ??
        findSameTickSpawnPosition(events, event.targetEnemyId, event.tick, currentGame);

      return origin === null || target === null
        ? []
        : [
            Object.freeze({
              origin,
              target,
              expiresAtMilliseconds: nowMilliseconds + durationMilliseconds,
            }),
          ];
    }),
  );
