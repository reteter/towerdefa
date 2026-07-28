import { describe, expect, it } from "vitest";

import { createGameView, type GameContent } from "../../../src/simulation/public.ts";
import {
  buildEnemyState,
  buildGameContent,
  buildGameState,
  buildWaveDefinition,
  buildWaveEntry,
  FIXTURE_IDS,
} from "../fixtures/builders.ts";
import { runScenario, type ScenarioDefinition } from "../harness.ts";

const command = (
  tick: number,
  sequence: number,
  value: ScenarioDefinition["commands"][number]["command"],
): ScenarioDefinition["commands"][number] => ({ tick, sequence, command: value });

describe("deterministic scenario boundaries", () => {
  it("audits the economy ledger for rewards, valid spending, and atomic rejections", () => {
    const content = buildGameContent();
    const result = runScenario({
      content,
      commands: [
        command(0, 1, { type: "buildTower", padId: "B1", towerTypeId: "bolt" }),
        command(0, 2, { type: "buildTower", padId: "B1", towerTypeId: "cannon" }),
        command(0, 3, { type: "startWave" }),
        command(1, 4, { type: "upgradeTower", towerId: 1 }),
        command(1, 5, { type: "buildTower", padId: "B2", towerTypeId: "missing" }),
      ],
      maximumTicks: 20,
    });

    expect(result.economyLedger).toEqual([
      expect.objectContaining({ type: "towerBuilt", currencyAfter: 450 }),
      expect.objectContaining({
        type: "commandRejected",
        reason: { type: "buildPadOccupied", padId: "B1" },
      }),
      expect.objectContaining({
        type: "towerUpgraded",
        towerId: 1,
        fromLevel: 1,
        toLevel: 2,
        currencyAfter: 430,
      }),
      expect.objectContaining({
        type: "commandRejected",
        reason: { type: "towerTypeNotFound", towerTypeId: "missing" },
      }),
      expect.objectContaining({ type: "enemyDestroyed", reward: 5, currencyAfter: 435 }),
    ]);
    expect(result.finalState.currency).toBe(435);
  });

  it("selects the earlier Spawn when Frontmost Enemies have equal Path Progress", () => {
    const content = buildGameContent({
      waves: [
        buildWaveDefinition("tie-wave", [
          buildWaveEntry(FIXTURE_IDS.enemyTypes.grunt),
          buildWaveEntry(FIXTURE_IDS.enemyTypes.grunt),
        ]),
      ],
    });
    const result = runScenario({
      content,
      commands: [
        command(0, 1, { type: "buildTower", padId: "B1", towerTypeId: "bolt" }),
        command(0, 2, { type: "startWave" }),
      ],
      maximumTicks: 1,
    });

    expect(result.eventLedger.find((event) => event.type === "towerAttacked")).toMatchObject({
      towerId: 1,
      targetEnemyId: 2,
      victimEnemyIds: [2],
    });
  });

  it("applies complete upgraded stats while preserving an already scheduled cooldown", () => {
    const content = buildGameContent();
    const result = runScenario({
      content,
      commands: [
        command(0, 1, { type: "buildTower", padId: "B1", towerTypeId: "bolt" }),
        command(0, 2, { type: "startWave" }),
        command(1, 3, { type: "upgradeTower", towerId: 1 }),
      ],
      maximumTicks: 2,
    });
    const tower = createGameView(result.finalState, content).towers[0]!;

    expect(tower).toMatchObject({
      id: 1,
      level: 2,
      damage: 15,
      attackIntervalTicks: 10,
      rangePixels: 100,
      nextAttackTick: 10,
    });
  });

  it("does not reach Victory until the final Wave's Active Enemy has resolved", () => {
    const content = buildGameContent();
    const activeEnemy = buildEnemyState(1);
    const result = runScenario({
      content,
      initialState: buildGameState(
        {
          status: "defense",
          currentWaveIndex: 4,
          nextEntityId: 2,
          wave: { elapsedTicks: 1, nextEntryIndex: 2, intermissionTicksRemaining: 0 },
          enemies: { 1: activeEnemy },
        },
        content,
      ),
      commands: [],
      maximumTicks: 1,
    });

    expect(result.status).toBe("defense");
    expect(result.finalState.enemies).toHaveProperty("1");
    expect(result.eventLedger.some((event) => event.type === "victory")).toBe(false);
  });

  it("gives Defeat precedence when the final Wave resolves on the leak tick", () => {
    const content: GameContent = buildGameContent({
      economy: { startingCurrency: 500, startingBaseHealth: 1 },
    });
    const leakingEnemy = buildEnemyState(1, { pathProgressUnits: 1_980 });
    const result = runScenario({
      content,
      initialState: buildGameState(
        {
          status: "defense",
          baseHealth: 1,
          currentWaveIndex: 4,
          nextEntityId: 2,
          wave: { elapsedTicks: 1, nextEntryIndex: 2, intermissionTicksRemaining: 0 },
          enemies: { 1: leakingEnemy },
        },
        content,
      ),
      commands: [],
      maximumTicks: 1,
    });

    expect(result.status).toBe("defeat");
    expect(result.finalState.baseHealth).toBe(0);
    expect(result.eventLedger.filter((event) => event.type === "defeat")).toHaveLength(1);
    expect(result.eventLedger.some((event) => event.type === "victory")).toBe(false);
  });
});
