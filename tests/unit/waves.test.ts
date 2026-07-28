import { describe, expect, it } from "vitest";

import { gameContent } from "../../src/content/gameContent.ts";
import {
  getPendingEnemyCount,
  hasActiveEnemies,
  hasPendingEnemies,
  isCurrentWaveResolved,
  spawnWaveEntries,
} from "../../src/simulation/systems/waves.ts";
import { moveActiveEnemies } from "../../src/simulation/systems/movement.ts";
import {
  buildGameContent,
  buildGameState,
  buildWaveDefinition,
  buildWaveEntry,
  FIXTURE_IDS,
} from "../simulation/fixtures/builders.ts";

const deepFreeze = (value: unknown): void => {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) {
    return;
  }

  Object.freeze(value);
  for (const nestedValue of Object.values(value)) {
    deepFreeze(nestedValue);
  }
};

describe("wave spawning", () => {
  it("spawns equal-tick entries once in declaration order with monotonic IDs", () => {
    const entries = [
      buildWaveEntry(FIXTURE_IDS.enemyTypes.runner, { spawnTick: 2 }),
      buildWaveEntry(FIXTURE_IDS.enemyTypes.grunt, { spawnTick: 2 }),
      buildWaveEntry(FIXTURE_IDS.enemyTypes.armored, { spawnTick: 4 }),
    ];
    const content = buildGameContent({
      waves: [buildWaveDefinition("ordered-wave", entries)],
    });
    const beforeSchedule = buildGameState(
      {
        status: "defense",
        nextEntityId: 7,
        wave: {
          elapsedTicks: 1,
          nextEntryIndex: 0,
          intermissionTicksRemaining: 0,
        },
      },
      content,
    );

    expect(spawnWaveEntries(beforeSchedule, content)).toEqual({
      state: beforeSchedule,
      events: [],
    });

    const exactTick = {
      ...beforeSchedule,
      wave: {
        ...beforeSchedule.wave,
        elapsedTicks: 2,
      },
    };
    deepFreeze(exactTick);
    deepFreeze(content);

    const first = spawnWaveEntries(exactTick, content);

    expect(first.events).toEqual([
      {
        type: "enemySpawned",
        tick: 0,
        enemyId: 7,
        enemyTypeId: FIXTURE_IDS.enemyTypes.runner,
        waveIndex: 0,
        entryIndex: 0,
      },
      {
        type: "enemySpawned",
        tick: 0,
        enemyId: 8,
        enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
        waveIndex: 0,
        entryIndex: 1,
      },
    ]);
    expect(first.state.nextEntityId).toBe(9);
    expect(first.state.wave.nextEntryIndex).toBe(2);
    expect(first.state.enemies).toEqual({
      7: {
        id: 7,
        enemyTypeId: FIXTURE_IDS.enemyTypes.runner,
        health: 10,
        pathProgressUnits: 0,
      },
      8: {
        id: 8,
        enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
        health: 20,
        pathProgressUnits: 0,
      },
    });
    expect(exactTick.nextEntityId).toBe(7);
    expect(exactTick.wave.nextEntryIndex).toBe(0);
    expect(exactTick.enemies).toEqual({});

    const repeated = spawnWaveEntries(first.state, content);

    expect(repeated).toEqual({ state: first.state, events: [] });
  });

  it.each(gameContent.waves.map((wave, waveIndex) => ({ wave, waveIndex })))(
    "spawns every $wave.id schedule entry at its exact relative tick",
    ({ wave, waveIndex }) => {
      let state = buildGameState(
        {
          status: "defense",
          currentWaveIndex: waveIndex,
          nextEntityId: 100,
        },
        gameContent,
      );
      const events = [];
      const lastTick = wave.entries.at(-1)?.spawnTick ?? 0;

      for (let elapsedTicks = 0; elapsedTicks <= lastTick; elapsedTicks += 1) {
        const result = spawnWaveEntries(
          {
            ...state,
            tick: elapsedTicks,
            wave: {
              ...state.wave,
              elapsedTicks,
            },
          },
          gameContent,
        );
        state = result.state;
        events.push(...result.events);
      }

      expect(
        events.map(({ tick, enemyId, enemyTypeId, entryIndex }) => ({
          tick,
          enemyId,
          enemyTypeId,
          entryIndex,
        })),
      ).toEqual(
        wave.entries.map((entry, entryIndex) => ({
          tick: entry.spawnTick,
          enemyId: 100 + entryIndex,
          enemyTypeId: entry.enemyTypeId,
          entryIndex,
        })),
      );
      expect(state.wave.nextEntryIndex).toBe(wave.entries.length);
      expect(state.nextEntityId).toBe(100 + wave.entries.length);
    },
  );

  it("makes a newly spawned Enemy active for later systems in the same tick", () => {
    const content = buildGameContent();
    const state = buildGameState({ status: "defense" }, content);

    const spawned = spawnWaveEntries(state, content);
    const moved = moveActiveEnemies(spawned.state, content);

    expect(spawned.state.enemies[1]).toEqual({
      id: 1,
      enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
      health: 20,
      pathProgressUnits: 0,
    });
    expect(moved.enemies[1]?.pathProgressUnits).toBe(20);
  });

  it("does not spawn outside Defense or beyond the configured Waves", () => {
    const content = buildGameContent();
    const preparation = buildGameState({}, content);
    const beyondWaves = buildGameState(
      {
        status: "defense",
        currentWaveIndex: content.waves.length,
      },
      content,
    );

    expect(spawnWaveEntries(preparation, content)).toEqual({
      state: preparation,
      events: [],
    });
    expect(spawnWaveEntries(beyondWaves, content)).toEqual({
      state: beyondWaves,
      events: [],
    });
    expect(getPendingEnemyCount(beyondWaves, content)).toBe(0);
  });

  it("rejects a scheduled entry whose Enemy definition is missing", () => {
    const content = buildGameContent({
      waves: [
        buildWaveDefinition("invalid-wave", [buildWaveEntry("missing-enemy", { spawnTick: 0 })]),
      ],
    });
    const state = buildGameState({ status: "defense" }, content);

    expect(() => spawnWaveEntries(state, content)).toThrow(
      'Wave entry references missing Enemy type "missing-enemy".',
    );
  });
});

describe("wave state queries", () => {
  it("distinguishes pending, active, and resolved Wave state", () => {
    const content = buildGameContent();
    const pending = buildGameState({ status: "defense" }, content);
    const active = buildGameState(
      {
        status: "defense",
        wave: {
          elapsedTicks: 0,
          nextEntryIndex: 1,
          intermissionTicksRemaining: 0,
        },
        enemies: {
          4: {
            id: 4,
            enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
            health: 20,
            pathProgressUnits: 0,
          },
        },
      },
      content,
    );
    const resolved = {
      ...active,
      enemies: {},
    };

    expect(getPendingEnemyCount(pending, content)).toBe(1);
    expect(hasPendingEnemies(pending, content)).toBe(true);
    expect(hasActiveEnemies(pending)).toBe(false);
    expect(isCurrentWaveResolved(pending, content)).toBe(false);

    expect(getPendingEnemyCount(active, content)).toBe(0);
    expect(hasPendingEnemies(active, content)).toBe(false);
    expect(hasActiveEnemies(active)).toBe(true);
    expect(isCurrentWaveResolved(active, content)).toBe(false);

    expect(isCurrentWaveResolved(resolved, content)).toBe(true);
  });
});
