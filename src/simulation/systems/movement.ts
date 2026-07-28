import type { GameContent } from "../../content/schema.ts";
import { getPathLengthUnits } from "../geometry.ts";
import type { EnemyLeakedEvent } from "../events.ts";
import type { EnemyId, EnemyState, GameState } from "../types.ts";

export interface ResolveLeaksResult {
  readonly state: GameState;
  readonly events: readonly EnemyLeakedEvent[];
}

const getEnemyIdsAscending = (state: GameState): EnemyId[] =>
  Object.keys(state.enemies)
    .map(Number)
    .sort((left, right) => left - right);

export const moveActiveEnemies = (state: GameState, content: GameContent): GameState => {
  const enemyIds = getEnemyIdsAscending(state);
  if (enemyIds.length === 0) {
    return state;
  }

  const enemies: Record<EnemyId, EnemyState> = {};

  for (const enemyId of enemyIds) {
    const enemy = state.enemies[enemyId]!;
    const definition = content.enemies[enemy.enemyTypeId];

    if (definition === undefined) {
      throw new Error(`Active Enemy references missing Enemy type "${enemy.enemyTypeId}".`);
    }

    enemies[enemyId] = {
      ...enemy,
      pathProgressUnits: enemy.pathProgressUnits + definition.speedPixelsPerSecond,
    };
  }

  return {
    ...state,
    enemies,
  };
};

export const resolveLeaks = (state: GameState, content: GameContent): ResolveLeaksResult => {
  const pathLengthUnits = getPathLengthUnits(content.map.path, content.pathProgressUnitsPerPixel);
  const leakingEnemyIds = getEnemyIdsAscending(state).filter(
    (enemyId) => state.enemies[enemyId]!.pathProgressUnits >= pathLengthUnits,
  );

  if (leakingEnemyIds.length === 0) {
    return { state, events: [] };
  }

  const enemies: Record<EnemyId, EnemyState> = { ...state.enemies };
  const events: EnemyLeakedEvent[] = [];
  let baseHealth = state.baseHealth;

  for (const enemyId of leakingEnemyIds) {
    const enemy = enemies[enemyId]!;
    const definition = content.enemies[enemy.enemyTypeId];

    if (definition === undefined) {
      throw new Error(`Leaking Enemy references missing Enemy type "${enemy.enemyTypeId}".`);
    }

    baseHealth = Math.max(0, baseHealth - definition.leakDamage);
    delete enemies[enemyId];
    events.push({
      type: "enemyLeaked",
      tick: state.tick,
      enemyId,
      leakDamage: definition.leakDamage,
      baseHealthAfter: baseHealth,
    });
  }

  return {
    state: {
      ...state,
      baseHealth,
      enemies,
    },
    events,
  };
};
