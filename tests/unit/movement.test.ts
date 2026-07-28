import { describe, expect, it } from "vitest";

import { moveActiveEnemies, resolveLeaks } from "../../src/simulation/systems/movement.ts";
import {
  buildEnemyDefinition,
  buildEnemyState,
  buildGameContent,
  buildGameState,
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

describe("enemy movement", () => {
  it("advances scalar integer Path Progress by speed in ascending spawn ID", () => {
    const content = buildGameContent();
    const state = buildGameState(
      {
        status: "defense",
        enemies: {
          9: buildEnemyState(9, {
            enemyTypeId: FIXTURE_IDS.enemyTypes.runner,
            pathProgressUnits: 101,
          }),
          3: buildEnemyState(3, {
            enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
            pathProgressUnits: 203,
          }),
        },
      },
      content,
    );
    deepFreeze(state);
    deepFreeze(content);

    const moved = moveActiveEnemies(state, content);

    expect(moved.enemies).toEqual({
      3: {
        ...state.enemies[3],
        pathProgressUnits: 223,
      },
      9: {
        ...state.enemies[9],
        pathProgressUnits: 141,
      },
    });
    expect(state.enemies[3]?.pathProgressUnits).toBe(203);
    expect(state.enemies[9]?.pathProgressUnits).toBe(101);
  });

  it("preserves the state when there are no Active Enemies", () => {
    const content = buildGameContent();
    const state = buildGameState({ status: "defense" }, content);

    expect(moveActiveEnemies(state, content)).toBe(state);
  });

  it("rejects an Active Enemy whose definition is missing", () => {
    const content = buildGameContent();
    const state = buildGameState(
      {
        status: "defense",
        enemies: {
          1: buildEnemyState(1, { enemyTypeId: "missing-enemy" }),
        },
      },
      content,
    );

    expect(() => moveActiveEnemies(state, content)).toThrow(
      'Active Enemy references missing Enemy type "missing-enemy".',
    );
  });
});

describe("leaks", () => {
  it("leaks exact and exceeded path arrivals once in spawn-ID order without Reward", () => {
    const grunt = buildEnemyDefinition(FIXTURE_IDS.enemyTypes.grunt, {
      speedPixelsPerSecond: 20,
      leakDamage: 2,
    });
    const runner = buildEnemyDefinition(FIXTURE_IDS.enemyTypes.runner, {
      speedPixelsPerSecond: 40,
      leakDamage: 3,
    });
    const content = buildGameContent({
      enemies: {
        [grunt.id]: grunt,
        [runner.id]: runner,
      },
    });
    const state = buildGameState(
      {
        tick: 12,
        status: "defense",
        currency: 123,
        baseHealth: 10,
        enemies: {
          8: buildEnemyState(8, { pathProgressUnits: 1979 }),
          5: buildEnemyState(5, {
            enemyTypeId: FIXTURE_IDS.enemyTypes.runner,
            pathProgressUnits: 1990,
          }),
          2: buildEnemyState(2, { pathProgressUnits: 1980 }),
        },
      },
      content,
    );
    deepFreeze(state);
    deepFreeze(content);

    const moved = moveActiveEnemies(state, content);
    const first = resolveLeaks(moved, content);

    expect(moved.enemies[2]?.pathProgressUnits).toBe(2000);
    expect(moved.enemies[5]?.pathProgressUnits).toBe(2030);
    expect(moved.enemies[8]?.pathProgressUnits).toBe(1999);
    expect(first.events).toEqual([
      {
        type: "enemyLeaked",
        tick: 12,
        enemyId: 2,
        leakDamage: 2,
        baseHealthAfter: 8,
      },
      {
        type: "enemyLeaked",
        tick: 12,
        enemyId: 5,
        leakDamage: 3,
        baseHealthAfter: 5,
      },
    ]);
    expect(first.state.baseHealth).toBe(5);
    expect(first.state.currency).toBe(123);
    expect(first.state.enemies).toEqual({
      8: moved.enemies[8],
    });
    expect(moved.baseHealth).toBe(10);
    expect(moved.enemies[2]).toBeDefined();

    const repeated = resolveLeaks(first.state, content);

    expect(repeated).toEqual({ state: first.state, events: [] });
  });

  it("floors Base Health at zero while resolving every same-tick Leak", () => {
    const grunt = buildEnemyDefinition(FIXTURE_IDS.enemyTypes.grunt, {
      leakDamage: 3,
    });
    const runner = buildEnemyDefinition(FIXTURE_IDS.enemyTypes.runner, {
      leakDamage: 1,
    });
    const content = buildGameContent({
      enemies: {
        [grunt.id]: grunt,
        [runner.id]: runner,
      },
    });
    const state = buildGameState(
      {
        tick: 4,
        status: "defense",
        baseHealth: 2,
        enemies: {
          1: buildEnemyState(1, { pathProgressUnits: 2000 }),
          2: buildEnemyState(2, {
            enemyTypeId: FIXTURE_IDS.enemyTypes.runner,
            pathProgressUnits: 2100,
          }),
        },
      },
      content,
    );

    const result = resolveLeaks(state, content);

    expect(result.state.baseHealth).toBe(0);
    expect(result.state.enemies).toEqual({});
    expect(result.events.map((event) => event.baseHealthAfter)).toEqual([0, 0]);
  });

  it("rejects a leaking Enemy whose definition is missing", () => {
    const content = buildGameContent();
    const state = buildGameState(
      {
        status: "defense",
        enemies: {
          1: buildEnemyState(1, {
            enemyTypeId: "missing-enemy",
            pathProgressUnits: 2000,
          }),
        },
      },
      content,
    );

    expect(() => resolveLeaks(state, content)).toThrow(
      'Leaking Enemy references missing Enemy type "missing-enemy".',
    );
  });
});
