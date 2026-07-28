import { describe, expect, it } from "vitest";

import { createGameView, type GameContent } from "../../../src/simulation/public.ts";
import {
  buildEnemyState,
  buildGameContent,
  buildGameState,
  buildMapDefinition,
  buildTowerDefinition,
  buildTowerLevel,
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

const buildUpgradeBoundaryContent = (): GameContent => {
  const base = buildGameContent();
  const map = buildMapDefinition();
  const bolt = buildTowerDefinition(FIXTURE_IDS.towerTypes.bolt, {
    levels: [
      buildTowerLevel({
        damage: 5,
        attackIntervalTicks: 10,
        rangePixels: 5,
      }),
      buildTowerLevel({
        level: 2,
        upgradeCostFromPreviousLevel: 20,
        damage: 15,
        attackIntervalTicks: 3,
        rangePixels: 15,
      }),
      buildTowerLevel({
        level: 3,
        upgradeCostFromPreviousLevel: 30,
        damage: 20,
        attackIntervalTicks: 2,
        rangePixels: 20,
      }),
    ],
  });

  return buildGameContent({
    map: {
      ...map,
      buildPads: map.buildPads.map((pad) =>
        pad.id === "B1" ? { ...pad, xPixels: 0, yPixels: 0 } : pad,
      ),
    },
    towers: {
      ...base.towers,
      [bolt.id]: bolt,
    },
    enemies: {
      ...base.enemies,
      [FIXTURE_IDS.enemyTypes.grunt]: {
        ...base.enemies[FIXTURE_IDS.enemyTypes.grunt]!,
        maxHealth: 50,
      },
    },
  });
};

describe("deterministic scenario boundaries", () => {
  it("audits the economy ledger for rewards, valid spending, and atomic rejections", () => {
    const content = buildGameContent({
      economy: { startingCurrency: 100, startingBaseHealth: 10 },
    });
    const result = runScenario({
      content,
      commands: [
        command(0, 1, { type: "buildTower", padId: "B1", towerTypeId: "bolt" }),
        command(0, 2, { type: "buildTower", padId: "B1", towerTypeId: "cannon" }),
        command(0, 3, { type: "startWave" }),
        command(1, 4, { type: "upgradeTower", towerId: 1 }),
        command(1, 5, { type: "buildTower", padId: "B2", towerTypeId: "cannon" }),
        command(1, 6, { type: "buildTower", padId: "B2", towerTypeId: "missing" }),
      ],
      maximumTicks: 20,
      checkpointTicks: [2],
    });

    expect(result.economyLedger).toEqual([
      {
        type: "towerBuilt",
        tick: 0,
        towerId: 1,
        padId: "B1",
        towerTypeId: "bolt",
        currencyAfter: 50,
      },
      {
        type: "commandRejected",
        tick: 0,
        sequence: 2,
        command: { type: "buildTower", padId: "B1", towerTypeId: "cannon" },
        reason: { type: "buildPadOccupied", padId: "B1" },
      },
      {
        type: "towerUpgraded",
        tick: 1,
        towerId: 1,
        fromLevel: 1,
        toLevel: 2,
        currencyAfter: 30,
      },
      {
        type: "commandRejected",
        tick: 1,
        sequence: 5,
        command: { type: "buildTower", padId: "B2", towerTypeId: "cannon" },
        reason: {
          type: "insufficientCurrency",
          requiredCurrency: 70,
          availableCurrency: 30,
        },
      },
      {
        type: "commandRejected",
        tick: 1,
        sequence: 6,
        command: { type: "buildTower", padId: "B2", towerTypeId: "missing" },
        reason: { type: "towerTypeNotFound", towerTypeId: "missing" },
      },
      {
        type: "enemyDestroyed",
        tick: 10,
        enemyId: 2,
        towerId: 1,
        reward: 5,
        currencyAfter: 35,
      },
    ]);
    expect(result.checkpoints[0]?.state.currency).toBe(30);
    expect(result.finalState.currency).toBe(35);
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
    const content = buildUpgradeBoundaryContent();
    const result = runScenario({
      content,
      commands: [
        command(0, 1, { type: "buildTower", padId: "B1", towerTypeId: "bolt" }),
        command(0, 2, { type: "startWave" }),
        command(1, 3, { type: "upgradeTower", towerId: 1 }),
      ],
      maximumTicks: 14,
      checkpointTicks: [1, 2, 11, 14],
    });
    const withoutUpgrade = runScenario({
      content,
      commands: [
        command(0, 1, { type: "buildTower", padId: "B1", towerTypeId: "bolt" }),
        command(0, 2, { type: "startWave" }),
      ],
      maximumTicks: 14,
    });
    const tower = createGameView(result.finalState, content).towers[0]!;
    const attackTicks = result.eventLedger
      .filter((event) => event.type === "towerAttacked")
      .map((event) => event.tick);
    const damage = result.eventLedger
      .filter((event) => event.type === "enemyDamaged")
      .map((event) => event.damageApplied);
    const healthAfterDamage = result.eventLedger
      .filter((event) => event.type === "enemyDamaged")
      .map((event) => event.healthAfter);

    expect(tower).toMatchObject({
      id: 1,
      level: 2,
      damage: 15,
      attackIntervalTicks: 3,
      rangePixels: 15,
      nextAttackTick: 16,
    });
    expect(attackTicks).toEqual([0, 10, 13]);
    expect(damage).toEqual([5, 15, 15]);
    expect(healthAfterDamage).toEqual([45, 30, 15]);
    expect(result.checkpoints.map(({ state }) => state.towers[1]?.nextAttackTick)).toEqual([
      10, 10, 13, 16,
    ]);
    expect(
      withoutUpgrade.eventLedger
        .filter((event) => event.type === "towerAttacked")
        .map((event) => event.tick),
    ).toEqual([0]);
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
