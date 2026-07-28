import type { GameContent, WaveDefinition } from "../../content/schema.ts";
import type { EnemySpawnedEvent } from "../events.ts";
import type { EnemyId, EnemyState, GameState } from "../types.ts";

export interface SpawnWaveEntriesResult {
  readonly state: GameState;
  readonly events: readonly EnemySpawnedEvent[];
}

const getCurrentWave = (state: GameState, content: GameContent): WaveDefinition | undefined =>
  content.waves[state.currentWaveIndex];

export const getPendingEnemyCount = (state: GameState, content: GameContent): number => {
  const wave = getCurrentWave(state, content);

  return wave === undefined ? 0 : Math.max(0, wave.entries.length - state.wave.nextEntryIndex);
};

export const hasPendingEnemies = (state: GameState, content: GameContent): boolean =>
  getPendingEnemyCount(state, content) > 0;

export const hasActiveEnemies = (state: GameState): boolean =>
  Object.keys(state.enemies).length > 0;

export const isCurrentWaveResolved = (state: GameState, content: GameContent): boolean =>
  !hasPendingEnemies(state, content) && !hasActiveEnemies(state);

export const spawnWaveEntries = (
  state: GameState,
  content: GameContent,
): SpawnWaveEntriesResult => {
  if (state.status !== "defense") {
    return { state, events: [] };
  }

  const wave = getCurrentWave(state, content);
  if (wave === undefined) {
    return { state, events: [] };
  }

  const enemies: Record<EnemyId, EnemyState> = { ...state.enemies };
  const events: EnemySpawnedEvent[] = [];
  let nextEntryIndex = state.wave.nextEntryIndex;
  let nextEntityId = state.nextEntityId;

  while (wave.entries[nextEntryIndex]?.spawnTick === state.wave.elapsedTicks) {
    const entryIndex = nextEntryIndex;
    const entry = wave.entries[entryIndex]!;
    const definition = content.enemies[entry.enemyTypeId];

    if (definition === undefined) {
      throw new Error(`Wave entry references missing Enemy type "${entry.enemyTypeId}".`);
    }

    const enemyId = nextEntityId;
    enemies[enemyId] = {
      id: enemyId,
      enemyTypeId: definition.id,
      health: definition.maxHealth,
      pathProgressUnits: 0,
    };
    events.push({
      type: "enemySpawned",
      tick: state.tick,
      enemyId,
      enemyTypeId: definition.id,
      waveIndex: state.currentWaveIndex,
      entryIndex,
    });

    nextEntryIndex += 1;
    nextEntityId += 1;
  }

  if (events.length === 0) {
    return { state, events };
  }

  return {
    state: {
      ...state,
      nextEntityId,
      wave: {
        ...state.wave,
        nextEntryIndex,
      },
      enemies,
    },
    events,
  };
};
