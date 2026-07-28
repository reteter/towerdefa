import { describe, expect, it } from "vitest";

import {
  assertGameStateInvariants,
  assertGameTransitionInvariants,
} from "../../src/simulation/invariants.ts";
import { stepGame } from "../../src/simulation/public.ts";
import {
  buildEnemyState,
  buildGameContent,
  buildGameState,
  buildTowerState,
} from "../simulation/fixtures/builders.ts";

describe("stepGame development invariants", () => {
  it("rejects an Entity ID shared by a Tower and an Active Enemy", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1");
    const enemy = buildEnemyState(1);
    const invalidState = buildGameState(
      {
        nextEntityId: 2,
        towers: { [tower.id]: tower },
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    expect(() => stepGame(invalidState, [], content)).toThrow(
      "Entity IDs must be unique across Towers and Enemies.",
    );
  });

  it("rejects an invalid Currency balance before running systems", () => {
    const content = buildGameContent();
    const invalidState = buildGameState({ currency: -1 }, content);

    expect(() => stepGame(invalidState, [], content)).toThrow(
      "Currency must be a nonnegative integer.",
    );
  });

  it("rejects an Active Enemy whose record key does not match its ID", () => {
    const content = buildGameContent();
    const enemy = buildEnemyState(2);
    const invalidState = buildGameState(
      {
        status: "defense",
        nextEntityId: 3,
        enemies: {
          1: enemy,
        },
      },
      content,
    );

    expect(() => stepGame(invalidState, [], content)).toThrow(
      "Enemy record key must match Enemy 2.",
    );
  });

  it("rejects Wave counters that have skipped a Pending Enemy Spawn tick", () => {
    const content = buildGameContent();
    const invalidState = buildGameState(
      {
        status: "defense",
        wave: {
          elapsedTicks: 1,
          nextEntryIndex: 0,
          intermissionTicksRemaining: 0,
        },
      },
      content,
    );

    expect(() => stepGame(invalidState, [], content)).toThrow(
      "Wave counters cannot skip a pending Spawn tick.",
    );
  });

  it("rejects a next Entity ID that does not exceed allocated IDs", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1");
    const invalidState = buildGameState(
      {
        nextEntityId: 1,
        towers: {
          [tower.id]: tower,
        },
      },
      content,
    );

    expect(() => stepGame(invalidState, [], content)).toThrow(
      "Next Entity ID must exceed every allocated Entity ID.",
    );
  });

  it("rejects an impossible Game Status transition", () => {
    const content = buildGameContent();
    const previous = buildGameState({}, content);
    const next = buildGameState(
      {
        tick: 1,
        status: "victory",
        currentWaveIndex: content.waves.length - 1,
        wave: {
          elapsedTicks: 1,
          nextEntryIndex: content.waves.at(-1)!.entries.length,
          intermissionTicksRemaining: 0,
        },
      },
      content,
    );

    expect(() => assertGameTransitionInvariants(previous, next)).toThrow(
      "Invalid Game Status transition from preparation to victory.",
    );
  });

  it.each([
    {
      name: "Preparation to Defense advancing past Wave 1",
      previous: { status: "preparation" as const, currentWaveIndex: 0 },
      next: { status: "defense" as const, currentWaveIndex: 1 },
      message: "Preparation to Defense must keep the current Wave index.",
    },
    {
      name: "Defense to Intermission retaining the resolved Wave",
      previous: { status: "defense" as const, currentWaveIndex: 1 },
      next: { status: "intermission" as const, currentWaveIndex: 1 },
      message: "Defense to Intermission must advance the current Wave index by one.",
    },
    {
      name: "Intermission to Defense skipping its pending Wave",
      previous: { status: "intermission" as const, currentWaveIndex: 1 },
      next: { status: "defense" as const, currentWaveIndex: 2 },
      message: "Intermission to Defense must keep the current Wave index.",
    },
  ])("rejects $name", ({ previous: previousPhase, next: nextPhase, message }) => {
    const content = buildGameContent();
    const previous = buildGameState(
      {
        ...previousPhase,
        wave:
          previousPhase.status === "intermission"
            ? {
                elapsedTicks: 0,
                nextEntryIndex: 0,
                intermissionTicksRemaining: 0,
              }
            : {
                elapsedTicks: 0,
                nextEntryIndex: 0,
                intermissionTicksRemaining: 0,
              },
      },
      content,
    );
    const next = buildGameState(
      {
        ...nextPhase,
        tick: previous.tick + 1,
        wave: {
          elapsedTicks: 0,
          nextEntryIndex: 0,
          intermissionTicksRemaining: nextPhase.status === "intermission" ? 240 : 0,
        },
      },
      content,
    );

    expect(() => assertGameStateInvariants(previous, content)).not.toThrow();
    expect(() => assertGameStateInvariants(next, content)).not.toThrow();
    expect(() => assertGameTransitionInvariants(previous, next)).toThrow(message);
  });

  it.each([
    {
      name: "Base Health increase",
      previousOverrides: { baseHealth: 9 },
      nextOverrides: { baseHealth: 10 },
      message: "Base Health cannot increase.",
    },
    {
      name: "next Entity ID decrease",
      previousOverrides: { nextEntityId: 2 },
      nextOverrides: { nextEntityId: 1 },
      message: "Next Entity ID cannot decrease.",
    },
  ])("rejects a monotonicity violation: $name", ({ previousOverrides, nextOverrides, message }) => {
    const content = buildGameContent();
    const previous = buildGameState(previousOverrides, content);
    const next = buildGameState(
      {
        ...nextOverrides,
        tick: previous.tick + 1,
      },
      content,
    );

    expect(() => assertGameStateInvariants(previous, content)).not.toThrow();
    expect(() => assertGameStateInvariants(next, content)).not.toThrow();
    expect(() => assertGameTransitionInvariants(previous, next)).toThrow(message);
  });
});
