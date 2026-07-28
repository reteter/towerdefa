import type { GameContent } from "../content/schema.ts";
import { INTERMISSION_TICKS } from "./systems/lifecycle.ts";
import type { EnemyState, GameState, GameStatus, TowerState } from "./types.ts";

export const INITIAL_ENTITY_ID = 1;

function assertInvariant(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

export const assertCanonicalInitialState = (state: GameState, content: GameContent): void => {
  assertInvariant(state.tick === 0, "Initial game tick must be zero.");
  assertInvariant(state.status === "preparation", "Initial Game Status must be Preparation.");
  assertInvariant(
    state.currency === content.economy.startingCurrency,
    "Initial Currency must match content.",
  );
  assertInvariant(
    state.baseHealth === content.economy.startingBaseHealth,
    "Initial Base Health must match content.",
  );
  assertInvariant(
    state.nextEntityId === INITIAL_ENTITY_ID,
    "Initial entity ID counter must be canonical.",
  );
  assertInvariant(state.currentWaveIndex === 0, "Initial Wave index must be zero.");
  assertInvariant(state.wave.elapsedTicks === 0, "Initial Wave elapsed ticks must be zero.");
  assertInvariant(state.wave.nextEntryIndex === 0, "Initial Wave entry index must be zero.");
  assertInvariant(
    state.wave.intermissionTicksRemaining === 0,
    "Initial Intermission countdown must be zero.",
  );
  assertInvariant(Object.keys(state.towers).length === 0, "Initial Towers must be empty.");
  assertInvariant(Object.keys(state.enemies).length === 0, "Initial Enemies must be empty.");
};

const assertNonnegativeInteger = (value: number, label: string): void => {
  assertInvariant(Number.isInteger(value) && value >= 0, `${label} must be a nonnegative integer.`);
};

const requireCurrentWave = (state: GameState, content: GameContent) => {
  const wave = content.waves[state.currentWaveIndex];
  assertInvariant(wave !== undefined, "Current Wave index must reference content.");

  return wave;
};

const assertTower = (
  recordKey: string,
  tower: TowerState,
  content: GameContent,
  occupiedPadIds: Set<string>,
): void => {
  assertInvariant(Number(recordKey) === tower.id, `Tower record key must match Tower ${tower.id}.`);
  assertInvariant(
    Number.isInteger(tower.id) && tower.id >= INITIAL_ENTITY_ID,
    "Tower ID must be a positive integer.",
  );
  assertInvariant(
    content.map.buildPads.some(({ id }) => id === tower.padId),
    `Tower ${tower.id} must reference a Build Pad.`,
  );
  assertInvariant(!occupiedPadIds.has(tower.padId), `Build Pad ${tower.padId} must be unique.`);
  occupiedPadIds.add(tower.padId);

  const definition = content.towers[tower.towerTypeId];
  assertInvariant(definition !== undefined, `Tower ${tower.id} must reference a Tower type.`);
  assertInvariant(
    definition.levels.some(({ level }) => level === tower.level),
    `Tower ${tower.id} must reference a Tower Level.`,
  );
  assertNonnegativeInteger(tower.nextAttackTick, `Tower ${tower.id} next Attack tick`);
};

const assertEnemy = (recordKey: string, enemy: EnemyState, content: GameContent): void => {
  assertInvariant(Number(recordKey) === enemy.id, `Enemy record key must match Enemy ${enemy.id}.`);
  assertInvariant(
    Number.isInteger(enemy.id) && enemy.id >= INITIAL_ENTITY_ID,
    "Enemy ID must be a positive integer.",
  );
  assertInvariant(
    content.enemies[enemy.enemyTypeId] !== undefined,
    `Enemy ${enemy.id} must reference an Enemy type.`,
  );
  assertInvariant(
    Number.isInteger(enemy.health) && enemy.health > 0,
    `Active Enemy ${enemy.id} must have positive integer Health.`,
  );
  assertNonnegativeInteger(enemy.pathProgressUnits, `Enemy ${enemy.id} Path Progress`);
};

export const assertGameStateInvariants = (state: GameState, content: GameContent): void => {
  assertNonnegativeInteger(state.tick, "Game tick");
  assertNonnegativeInteger(state.currency, "Currency");
  assertNonnegativeInteger(state.baseHealth, "Base Health");
  assertInvariant(
    state.baseHealth <= content.economy.startingBaseHealth,
    "Base Health cannot exceed its initial value.",
  );
  assertInvariant(
    state.status === "defeat" ? state.baseHealth === 0 : state.baseHealth > 0,
    "Base Health must agree with Game Status.",
  );
  assertInvariant(
    Number.isInteger(state.nextEntityId) && state.nextEntityId >= INITIAL_ENTITY_ID,
    "Next Entity ID must be a positive integer.",
  );
  assertNonnegativeInteger(state.currentWaveIndex, "Current Wave index");
  const currentWave = requireCurrentWave(state, content);
  assertNonnegativeInteger(state.wave.elapsedTicks, "Wave elapsed ticks");
  assertNonnegativeInteger(state.wave.nextEntryIndex, "Wave entry index");
  assertInvariant(
    state.wave.nextEntryIndex <= currentWave.entries.length,
    "Wave entry index cannot exceed the current Wave schedule.",
  );
  const nextWaveEntry = currentWave.entries[state.wave.nextEntryIndex];
  assertInvariant(
    nextWaveEntry === undefined || nextWaveEntry.spawnTick >= state.wave.elapsedTicks,
    "Wave counters cannot skip a pending Spawn tick.",
  );
  assertNonnegativeInteger(state.wave.intermissionTicksRemaining, "Intermission ticks remaining");
  assertInvariant(
    state.wave.intermissionTicksRemaining <= INTERMISSION_TICKS,
    `Intermission ticks remaining cannot exceed ${INTERMISSION_TICKS}.`,
  );

  const occupiedPadIds = new Set<string>();
  const entityIds = new Set<number>();

  for (const [recordKey, tower] of Object.entries(state.towers)) {
    assertTower(recordKey, tower, content, occupiedPadIds);
    entityIds.add(tower.id);
  }

  for (const [recordKey, enemy] of Object.entries(state.enemies)) {
    assertEnemy(recordKey, enemy, content);
    assertInvariant(
      !entityIds.has(enemy.id),
      "Entity IDs must be unique across Towers and Enemies.",
    );
    entityIds.add(enemy.id);
  }

  const maximumEntityId = Math.max(0, ...entityIds);
  assertInvariant(
    state.nextEntityId > maximumEntityId,
    "Next Entity ID must exceed every allocated Entity ID.",
  );

  if (state.status === "preparation") {
    assertInvariant(state.currentWaveIndex === 0, "Preparation must reference Wave 1.");
    assertInvariant(state.wave.elapsedTicks === 0, "Preparation Wave elapsed ticks must be zero.");
    assertInvariant(state.wave.nextEntryIndex === 0, "Preparation Wave entry index must be zero.");
    assertInvariant(Object.keys(state.enemies).length === 0, "Preparation cannot have Enemies.");
  } else if (state.status === "intermission") {
    assertInvariant(state.currentWaveIndex > 0, "Intermission must reference the next Wave.");
    assertInvariant(state.wave.elapsedTicks === 0, "Intermission Wave elapsed ticks must be zero.");
    assertInvariant(state.wave.nextEntryIndex === 0, "Intermission Wave entry index must be zero.");
    assertInvariant(Object.keys(state.enemies).length === 0, "Intermission cannot have Enemies.");
  } else if (state.status === "defense") {
    assertInvariant(
      state.wave.intermissionTicksRemaining === 0,
      "Defense cannot retain an Intermission countdown.",
    );
  } else if (state.status === "victory") {
    assertInvariant(
      state.currentWaveIndex === content.waves.length - 1,
      "Victory must reference the final Wave.",
    );
    assertInvariant(
      state.wave.nextEntryIndex === currentWave.entries.length &&
        Object.keys(state.enemies).length === 0,
      "Victory requires a Resolved final Wave.",
    );
  }
};

const allowedStatusTransitions: Readonly<Record<GameStatus, readonly GameStatus[]>> = {
  preparation: ["preparation", "defense"],
  defense: ["defense", "intermission", "victory", "defeat"],
  intermission: ["intermission", "defense"],
  victory: ["victory"],
  defeat: ["defeat"],
};

export const assertGameTransitionInvariants = (previous: GameState, next: GameState): void => {
  assertInvariant(next.tick === previous.tick + 1, "A simulation step must advance one tick.");
  assertInvariant(
    allowedStatusTransitions[previous.status].includes(next.status),
    `Invalid Game Status transition from ${previous.status} to ${next.status}.`,
  );
  assertInvariant(next.baseHealth <= previous.baseHealth, "Base Health cannot increase.");
  assertInvariant(next.nextEntityId >= previous.nextEntityId, "Next Entity ID cannot decrease.");
  if (previous.status === "defense" && next.status === "intermission") {
    assertInvariant(
      next.currentWaveIndex === previous.currentWaveIndex + 1,
      "Defense to Intermission must advance the current Wave index by one.",
    );
  } else if (previous.status === "preparation" && next.status === "defense") {
    assertInvariant(
      next.currentWaveIndex === previous.currentWaveIndex,
      "Preparation to Defense must keep the current Wave index.",
    );
  } else if (previous.status === "intermission" && next.status === "defense") {
    assertInvariant(
      next.currentWaveIndex === previous.currentWaveIndex,
      "Intermission to Defense must keep the current Wave index.",
    );
  } else {
    assertInvariant(
      next.currentWaveIndex === previous.currentWaveIndex,
      "Current Wave index can advance only when Defense enters Intermission.",
    );
  }
};
