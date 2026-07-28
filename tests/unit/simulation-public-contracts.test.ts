import { describe, expect, expectTypeOf, it } from "vitest";

import type {
  CommandRejectionReason,
  GameCommand,
  GameContent,
  GameEvent,
  GameState,
  GameStatus,
  SimulationApi,
} from "../../src/simulation/public.ts";

const gameStatuses = {
  preparation: true,
  defense: true,
  intermission: true,
  victory: true,
  defeat: true,
} as const satisfies Readonly<Record<GameStatus, true>>;

const commandKinds = {
  buildTower: true,
  upgradeTower: true,
  startWave: true,
  startNextWave: true,
} as const satisfies Readonly<Record<GameCommand["type"], true>>;

const commandRejectionReasons = {
  wrongTick: true,
  gameStatusDoesNotAllowCommand: true,
  buildPadNotFound: true,
  buildPadOccupied: true,
  towerTypeNotFound: true,
  towerNotFound: true,
  insufficientCurrency: true,
  maximumTowerLevel: true,
} as const satisfies Readonly<Record<CommandRejectionReason["type"], true>>;

const eventKinds = {
  commandRejected: true,
  towerBuilt: true,
  towerUpgraded: true,
  enemySpawned: true,
  towerAttacked: true,
  enemyDamaged: true,
  enemyDestroyed: true,
  enemyLeaked: true,
  waveStarted: true,
  waveResolved: true,
  intermissionStarted: true,
  intermissionSkipped: true,
  victory: true,
  defeat: true,
} as const satisfies Readonly<Record<GameEvent["type"], true>>;

const consumeOneTick = (
  simulation: SimulationApi,
  state: GameState,
  content: GameContent,
  commands: readonly GameCommand[],
) => {
  const scheduledCommands = commands.map((command, sequence) => ({
    tick: state.tick,
    sequence,
    command,
  }));
  const result = simulation.stepGame(state, scheduledCommands, content);

  return simulation.createGameView(result.state, content);
};

const compileReadonlyGuard = (state: GameState) => {
  // @ts-expect-error Canonical simulation state is immutable at the public seam.
  state.tick += 1;
};

describe("simulation public contract", () => {
  it("exposes every Game Status, command, and observability event", () => {
    expect(Object.keys(gameStatuses)).toHaveLength(5);
    expect(Object.keys(commandKinds)).toEqual([
      "buildTower",
      "upgradeTower",
      "startWave",
      "startNextWave",
    ]);
    expect(Object.keys(commandRejectionReasons)).toHaveLength(8);
    expect(Object.keys(eventKinds)).toHaveLength(14);
  });

  it("exposes creation, one-tick stepping, and read-view function contracts", () => {
    expectTypeOf<SimulationApi["createGame"]>().toBeFunction();
    expectTypeOf<SimulationApi["stepGame"]>().toBeFunction();
    expectTypeOf<SimulationApi["createGameView"]>().toBeFunction();
    expectTypeOf(consumeOneTick).toBeFunction();
  });

  it("keeps Pause separate from Game Status", () => {
    // @ts-expect-error Pause is application runtime state, not a Game Status.
    const invalidStatus: GameStatus = "paused";

    expect(invalidStatus).toBe("paused");
    expectTypeOf(compileReadonlyGuard).toBeFunction();
  });
});
