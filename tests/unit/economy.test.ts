import { describe, expect, it } from "vitest";

import type { GameCommand, ScheduledCommand } from "../../src/simulation/commands.ts";
import { getBuildTowerCapability, getUpgradeTowerCapability } from "../../src/simulation/public.ts";
import { applyEconomyCommand } from "../../src/simulation/systems/commands.ts";
import {
  buildGameContent,
  buildGameState,
  buildTowerState,
} from "../simulation/fixtures/builders.ts";

const schedule = (command: GameCommand, sequence = 1): ScheduledCommand => ({
  tick: 0,
  sequence,
  command,
});

describe("Build Tower economy", () => {
  it.each([
    { currency: 50, enabled: true, affordable: true, reason: null },
    {
      currency: 49,
      enabled: false,
      affordable: false,
      reason: {
        type: "insufficientCurrency",
        requiredCurrency: 50,
        availableCurrency: 49,
      },
    },
  ])(
    "shares the authoritative Build Tower capability at the $currency Currency boundary",
    ({ currency, enabled, affordable, reason }) => {
      const content = buildGameContent({
        economy: { startingCurrency: currency, startingBaseHealth: 10 },
      });
      const state = buildGameState({}, content);

      expect(
        getBuildTowerCapability(
          state,
          { type: "buildTower", padId: "B1", towerTypeId: "bolt" },
          content,
        ),
      ).toEqual({
        enabled,
        rejectionReason: reason,
        buildCost: 50,
        affordable,
      });
    },
  );

  it("deducts the exact Build Cost and allocates a deterministic immediately eligible Tower", () => {
    const content = buildGameContent({
      economy: { startingCurrency: 50, startingBaseHealth: 10 },
    });
    const state = buildGameState({ nextEntityId: 17 }, content);

    const result = applyEconomyCommand(
      state,
      schedule({ type: "buildTower", padId: "B2", towerTypeId: "bolt" }, 4),
      content,
    );

    expect(result).toEqual({
      state: {
        ...state,
        currency: 0,
        nextEntityId: 18,
        towers: {
          17: {
            id: 17,
            padId: "B2",
            towerTypeId: "bolt",
            level: 1,
            nextAttackTick: 0,
          },
        },
      },
      events: [
        {
          type: "towerBuilt",
          tick: 0,
          towerId: 17,
          padId: "B2",
          towerTypeId: "bolt",
          currencyAfter: 0,
        },
      ],
    });
    expect(state.currency).toBe(50);
    expect(state.nextEntityId).toBe(17);
    expect(state.towers).toEqual({});
  });

  it("rejects Build Tower when one Currency short and never creates a negative balance", () => {
    const content = buildGameContent({
      economy: { startingCurrency: 49, startingBaseHealth: 10 },
    });
    const state = buildGameState({}, content);
    const command = schedule({ type: "buildTower", padId: "B1", towerTypeId: "bolt" });

    const result = applyEconomyCommand(state, command, content);

    expect(result?.events).toEqual([
      {
        type: "commandRejected",
        tick: 0,
        sequence: 1,
        command: command.command,
        reason: {
          type: "insufficientCurrency",
          requiredCurrency: 50,
          availableCurrency: 49,
        },
      },
    ]);
    expect(result?.state).toBe(state);
    expect(result?.state.currency).toBe(49);
  });

  it("fails loudly when validated content has no Tower Level 1", () => {
    const baseContent = buildGameContent();
    const bolt = baseContent.towers["bolt"];
    if (bolt === undefined) {
      throw new Error("Fixture Bolt Tower is missing.");
    }
    const content = buildGameContent({
      towers: {
        ...baseContent.towers,
        bolt: {
          ...bolt,
          levels: bolt.levels.filter((level) => level.level !== 1),
        },
      },
    });
    const state = buildGameState({}, content);

    expect(() =>
      applyEconomyCommand(
        state,
        schedule({ type: "buildTower", padId: "B1", towerTypeId: "bolt" }),
        content,
      ),
    ).toThrow('Tower type "bolt" has no level 1 definition.');
  });
});

describe("Upgrade Tower economy", () => {
  it.each([
    { currency: 20, enabled: true, affordable: true, reason: null },
    {
      currency: 19,
      enabled: false,
      affordable: false,
      reason: {
        type: "insufficientCurrency",
        requiredCurrency: 20,
        availableCurrency: 19,
      },
    },
  ])(
    "shares the authoritative Upgrade Tower capability at the $currency Currency boundary",
    ({ currency, enabled, affordable, reason }) => {
      const content = buildGameContent({
        economy: { startingCurrency: currency, startingBaseHealth: 10 },
      });
      const tower = buildTowerState(5, "B3");
      const state = buildGameState({ towers: { [tower.id]: tower } }, content);

      expect(
        getUpgradeTowerCapability(state, { type: "upgradeTower", towerId: tower.id }, content),
      ).toEqual({
        enabled,
        rejectionReason: reason,
        upgradeCost: 20,
        affordable,
        maximumLevel: false,
      });
    },
  );

  it("applies the next complete level for the exact Upgrade Cost and preserves Cooldown", () => {
    const content = buildGameContent({
      economy: { startingCurrency: 20, startingBaseHealth: 10 },
    });
    const tower = buildTowerState(5, "B3", { nextAttackTick: 19 });
    const state = buildGameState(
      {
        nextEntityId: 6,
        towers: { [tower.id]: tower },
      },
      content,
    );

    const result = applyEconomyCommand(
      state,
      schedule({ type: "upgradeTower", towerId: tower.id }, 9),
      content,
    );

    expect(result).toEqual({
      state: {
        ...state,
        currency: 0,
        towers: {
          [tower.id]: {
            ...tower,
            level: 2,
            nextAttackTick: 19,
          },
        },
      },
      events: [
        {
          type: "towerUpgraded",
          tick: 0,
          towerId: tower.id,
          fromLevel: 1,
          toLevel: 2,
          currencyAfter: 0,
        },
      ],
    });

    const upgradedLevel = content.towers[tower.towerTypeId]?.levels.find(
      (level) => level.level === result?.state.towers[tower.id]?.level,
    );
    expect(upgradedLevel).toMatchObject({
      level: 2,
      upgradeCostFromPreviousLevel: 20,
      damage: 15,
    });
    expect(state.towers[tower.id]).toBe(tower);
  });

  it("rejects Upgrade Tower when one Currency short and preserves the Tower", () => {
    const content = buildGameContent({
      economy: { startingCurrency: 19, startingBaseHealth: 10 },
    });
    const tower = buildTowerState(5, "B3", { nextAttackTick: 19 });
    const state = buildGameState({ towers: { [tower.id]: tower } }, content);
    const command = schedule({ type: "upgradeTower", towerId: tower.id });

    const result = applyEconomyCommand(state, command, content);

    expect(result?.events).toEqual([
      {
        type: "commandRejected",
        tick: 0,
        sequence: 1,
        command: command.command,
        reason: {
          type: "insufficientCurrency",
          requiredCurrency: 20,
          availableCurrency: 19,
        },
      },
    ]);
    expect(result?.state).toBe(state);
    expect(result?.state.towers[tower.id]).toBe(tower);
  });

  it("uses the next Tower Level row's Upgrade Cost", () => {
    const content = buildGameContent({
      economy: { startingCurrency: 30, startingBaseHealth: 10 },
    });
    const tower = buildTowerState(2, "B1", { level: 2 });
    const state = buildGameState({ towers: { [tower.id]: tower } }, content);

    const result = applyEconomyCommand(
      state,
      schedule({ type: "upgradeTower", towerId: tower.id }),
      content,
    );

    expect(result?.state.currency).toBe(0);
    expect(result?.state.towers[tower.id]?.level).toBe(3);
  });

  it.each(["preparation", "defense", "intermission"] as const)(
    "can Upgrade Tower during %s without mutating frozen input",
    (status) => {
      const content = buildGameContent();
      const tower = Object.freeze(buildTowerState(2, "B1"));
      const towers = Object.freeze({ [tower.id]: tower });
      const state = Object.freeze(buildGameState({ status, towers }, content));

      const result = applyEconomyCommand(
        state,
        schedule({ type: "upgradeTower", towerId: tower.id }),
        content,
      );

      expect(result?.events[0]?.type).toBe("towerUpgraded");
      expect(state.towers[tower.id]).toBe(tower);
      expect(state.currency).toBe(500);
    },
  );

  it("rejects a Tower whose type is absent from content", () => {
    const content = buildGameContent();
    const tower = buildTowerState(2, "B1", { towerTypeId: "unknown" });
    const state = buildGameState({ towers: { [tower.id]: tower } }, content);
    const command = schedule({ type: "upgradeTower", towerId: tower.id });

    const result = applyEconomyCommand(state, command, content);

    expect(result?.events).toEqual([
      {
        type: "commandRejected",
        tick: 0,
        sequence: 1,
        command: command.command,
        reason: { type: "towerTypeNotFound", towerTypeId: "unknown" },
      },
    ]);
    expect(result?.state).toBe(state);
  });

  it("fails loudly when a validated next Tower Level has no Upgrade Cost", () => {
    const baseContent = buildGameContent();
    const bolt = baseContent.towers["bolt"];
    if (bolt === undefined) {
      throw new Error("Fixture Bolt Tower is missing.");
    }
    const content = buildGameContent({
      towers: {
        ...baseContent.towers,
        bolt: {
          ...bolt,
          levels: bolt.levels.map((level) =>
            level.level === 2 ? { ...level, upgradeCostFromPreviousLevel: null } : level,
          ),
        },
      },
    });
    const tower = buildTowerState(2, "B1");
    const state = buildGameState({ towers: { [tower.id]: tower } }, content);

    expect(() =>
      applyEconomyCommand(state, schedule({ type: "upgradeTower", towerId: tower.id }), content),
    ).toThrow('Tower type "bolt" level 2 has no Upgrade Cost.');
  });
});
