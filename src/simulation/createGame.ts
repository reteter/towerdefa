import type { GameContent } from "../content/schema.ts";
import { assertCanonicalInitialState, INITIAL_ENTITY_ID } from "./invariants.ts";
import type { GameState } from "./types.ts";

export const createGame = (content: GameContent): GameState => {
  const state: GameState = {
    tick: 0,
    status: "preparation",
    currency: content.economy.startingCurrency,
    baseHealth: content.economy.startingBaseHealth,
    nextEntityId: INITIAL_ENTITY_ID,
    currentWaveIndex: 0,
    wave: {
      elapsedTicks: 0,
      nextEntryIndex: 0,
      intermissionTicksRemaining: 0,
    },
    towers: {},
    enemies: {},
  };

  assertCanonicalInitialState(state, content);

  return state;
};
