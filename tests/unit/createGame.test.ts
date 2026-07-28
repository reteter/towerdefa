import { describe, expect, it } from "vitest";

import { createGame } from "../../src/simulation/public.ts";
import { assertCanonicalInitialState } from "../../src/simulation/invariants.ts";
import { buildGameContent } from "../simulation/fixtures/builders.ts";

const deepFreeze = (value: unknown): void => {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) {
    return;
  }

  Object.freeze(value);
  for (const nestedValue of Object.values(value)) {
    deepFreeze(nestedValue);
  }
};

describe("createGame", () => {
  it("creates the complete canonical initial state from content", () => {
    const content = buildGameContent({
      economy: {
        startingCurrency: 240,
        startingBaseHealth: 20,
      },
    });

    expect(createGame(content)).toEqual({
      tick: 0,
      status: "preparation",
      currency: 240,
      baseHealth: 20,
      nextEntityId: 1,
      currentWaveIndex: 0,
      wave: {
        elapsedTicks: 0,
        nextEntryIndex: 0,
        intermissionTicksRemaining: 0,
      },
      towers: {},
      enemies: {},
    });
  });

  it("reconstructs identical IDs, counters, and serialized state", () => {
    const content = buildGameContent();
    const firstGame = createGame(content);
    const restartedGame = createGame(content);

    expect(restartedGame).not.toBe(firstGame);
    expect(restartedGame.towers).not.toBe(firstGame.towers);
    expect(restartedGame.enemies).not.toBe(firstGame.enemies);
    expect(JSON.stringify(restartedGame)).toBe(JSON.stringify(firstGame));
    expect(JSON.stringify(firstGame)).toBe(
      '{"tick":0,"status":"preparation","currency":500,"baseHealth":10,' +
        '"nextEntityId":1,"currentWaveIndex":0,"wave":{"elapsedTicks":0,' +
        '"nextEntryIndex":0,"intermissionTicksRemaining":0},"towers":{},"enemies":{}}',
    );
  });

  it("does not mutate even deeply frozen input content", () => {
    const content = buildGameContent();
    const serializedContent = JSON.stringify(content);
    deepFreeze(content);

    expect(() => createGame(content)).not.toThrow();
    expect(JSON.stringify(content)).toBe(serializedContent);
  });

  it("reports a violated canonical initial-state invariant", () => {
    const content = buildGameContent();
    const invalidState = {
      ...createGame(content),
      tick: 1,
    };

    expect(() => assertCanonicalInitialState(invalidState, content)).toThrow(
      "Initial game tick must be zero.",
    );
  });
});
