import { describe, expect, it } from "vitest";

import type { GameCommand, ScheduledCommand } from "../../src/simulation/commands.ts";
import { applyEconomyCommand } from "../../src/simulation/systems/commands.ts";
import {
  buildGameContent,
  buildGameState,
  buildTowerState,
} from "../simulation/fixtures/builders.ts";

const schedule = (
  command: GameCommand,
  overrides: Partial<Omit<ScheduledCommand, "command">> = {},
): ScheduledCommand => ({
  tick: 0,
  sequence: 1,
  command,
  ...overrides,
});

describe("economy command application", () => {
  it("leaves non-economy commands for the lifecycle integrator", () => {
    const content = buildGameContent();
    const state = buildGameState({}, content);

    expect(applyEconomyCommand(state, schedule({ type: "startWave" }), content)).toBeNull();
    expect(applyEconomyCommand(state, schedule({ type: "startNextWave" }), content)).toBeNull();
  });

  it("rejects a command scheduled for a different tick without changing state", () => {
    const content = buildGameContent();
    const state = buildGameState({ tick: 7 }, content);
    const command = schedule(
      { type: "buildTower", padId: "B1", towerTypeId: "bolt" },
      { tick: 6, sequence: 12 },
    );

    const result = applyEconomyCommand(state, command, content);

    expect(result).toEqual({
      state,
      events: [
        {
          type: "commandRejected",
          tick: 7,
          sequence: 12,
          command: command.command,
          reason: {
            type: "wrongTick",
            currentTick: 7,
            scheduledTick: 6,
          },
        },
      ],
    });
    expect(result?.state).toBe(state);
  });

  it.each(["preparation", "defense", "intermission"] as const)(
    "allows Build Tower during %s",
    (status) => {
      const content = buildGameContent();
      const state = buildGameState({ status }, content);

      const result = applyEconomyCommand(
        state,
        schedule({ type: "buildTower", padId: "B1", towerTypeId: "bolt" }),
        content,
      );

      expect(result?.events[0]?.type).toBe("towerBuilt");
    },
  );

  it.each(["victory", "defeat"] as const)(
    "rejects Build Tower during terminal status %s atomically",
    (status) => {
      const content = buildGameContent();
      const state = buildGameState({ status }, content);
      const command = schedule({
        type: "buildTower",
        padId: "B1",
        towerTypeId: "bolt",
      });

      const result = applyEconomyCommand(state, command, content);

      expect(result).toEqual({
        state,
        events: [
          {
            type: "commandRejected",
            tick: 0,
            sequence: 1,
            command: command.command,
            reason: {
              type: "gameStatusDoesNotAllowCommand",
              status,
            },
          },
        ],
      });
      expect(result?.state).toBe(state);
    },
  );

  it.each(["victory", "defeat"] as const)(
    "rejects Upgrade Tower during terminal status %s atomically",
    (status) => {
      const content = buildGameContent();
      const tower = buildTowerState(4, "B1");
      const state = buildGameState({ status, towers: { [tower.id]: tower } }, content);
      const command = schedule({ type: "upgradeTower", towerId: tower.id });

      const result = applyEconomyCommand(state, command, content);

      expect(result?.events).toEqual([
        {
          type: "commandRejected",
          tick: 0,
          sequence: 1,
          command: command.command,
          reason: {
            type: "gameStatusDoesNotAllowCommand",
            status,
          },
        },
      ]);
      expect(result?.state).toBe(state);
    },
  );

  it.each([
    {
      name: "an unknown Build Pad",
      state: {},
      command: { type: "buildTower", padId: "unknown", towerTypeId: "bolt" } as const,
      reason: { type: "buildPadNotFound", padId: "unknown" } as const,
    },
    {
      name: "an occupied Build Pad",
      state: { towers: { 3: buildTowerState(3, "B1") } },
      command: { type: "buildTower", padId: "B1", towerTypeId: "bolt" } as const,
      reason: { type: "buildPadOccupied", padId: "B1" } as const,
    },
    {
      name: "an unknown Tower type",
      state: {},
      command: { type: "buildTower", padId: "B1", towerTypeId: "unknown" } as const,
      reason: { type: "towerTypeNotFound", towerTypeId: "unknown" } as const,
    },
  ])("rejects $name atomically", ({ state: stateOverrides, command, reason }) => {
    const content = buildGameContent();
    const state = buildGameState(stateOverrides, content);
    const scheduledCommand = schedule(command);

    const result = applyEconomyCommand(state, scheduledCommand, content);

    expect(result?.events).toEqual([
      {
        type: "commandRejected",
        tick: 0,
        sequence: 1,
        command: scheduledCommand.command,
        reason,
      },
    ]);
    expect(result?.state).toBe(state);
  });

  it("rejects an unknown Tower atomically", () => {
    const content = buildGameContent();
    const state = buildGameState({}, content);
    const command = schedule({ type: "upgradeTower", towerId: 99 });

    const result = applyEconomyCommand(state, command, content);

    expect(result?.events).toEqual([
      {
        type: "commandRejected",
        tick: 0,
        sequence: 1,
        command: command.command,
        reason: { type: "towerNotFound", towerId: 99 },
      },
    ]);
    expect(result?.state).toBe(state);
  });

  it("rejects a maximum Tower Level atomically", () => {
    const content = buildGameContent();
    const tower = buildTowerState(8, "B1", { level: 3 });
    const state = buildGameState({ towers: { [tower.id]: tower } }, content);
    const command = schedule({ type: "upgradeTower", towerId: tower.id });

    const result = applyEconomyCommand(state, command, content);

    expect(result?.events).toEqual([
      {
        type: "commandRejected",
        tick: 0,
        sequence: 1,
        command: command.command,
        reason: { type: "maximumTowerLevel", towerId: tower.id },
      },
    ]);
    expect(result?.state).toBe(state);
  });
});
