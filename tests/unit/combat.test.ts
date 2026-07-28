import { describe, expect, it } from "vitest";

import { resolveTowerAttacks } from "../../src/simulation/systems/combat.ts";
import {
  buildEnemyState,
  buildGameContent,
  buildGameState,
  buildTowerState,
  FIXTURE_IDS,
} from "../simulation/fixtures/builders.ts";

describe("resolveTowerAttacks", () => {
  it("attacks at nextAttackTick and schedules the full Attack Interval", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1", { nextAttackTick: 5 });
    const enemy = buildEnemyState(2, {
      health: 20,
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        tick: 5,
        towers: { [tower.id]: tower },
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.state.towers[tower.id]?.nextAttackTick).toBe(15);
    expect(result.state.enemies[enemy.id]?.health).toBe(10);
    expect(result.events).toEqual([
      {
        type: "towerAttacked",
        tick: 5,
        towerId: 1,
        targetEnemyId: 2,
        damageType: "light",
        victimEnemyIds: [2],
      },
      {
        type: "enemyDamaged",
        tick: 5,
        enemyId: 2,
        towerId: 1,
        damageType: "light",
        damageApplied: 10,
        healthAfter: 10,
      },
    ]);
    expect(state.towers[tower.id]).toEqual(tower);
    expect(state.enemies[enemy.id]).toEqual(enemy);
  });

  it("leaves a Tower immediately eligible when no Target exists", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1");
    const state = buildGameState(
      {
        tick: 5,
        towers: { [tower.id]: tower },
        enemies: {},
      },
      content,
    );

    const noTargetResult = resolveTowerAttacks(state, content);

    expect(noTargetResult.state.towers[tower.id]?.nextAttackTick).toBe(0);
    expect(noTargetResult.events).toEqual([]);

    const enemy = buildEnemyState(2, {
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const targetAvailableResult = resolveTowerAttacks(
      {
        ...noTargetResult.state,
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    expect(targetAvailableResult.events[0]).toMatchObject({
      type: "towerAttacked",
      tick: 5,
      towerId: 1,
      targetEnemyId: 2,
    });
  });

  it("does not attack before nextAttackTick", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1", { nextAttackTick: 5 });
    const enemy = buildEnemyState(2, {
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        tick: 4,
        towers: { [tower.id]: tower },
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.events).toEqual([]);
    expect(result.state.towers[tower.id]).toEqual(tower);
    expect(result.state.enemies[enemy.id]).toEqual(enemy);
  });

  it("uses the current Tower Level Attack Interval after the next eligible attack", () => {
    const baseContent = buildGameContent();
    const boltDefinition = baseContent.towers[FIXTURE_IDS.towerTypes.bolt]!;
    const content = buildGameContent({
      towers: {
        ...baseContent.towers,
        [boltDefinition.id]: {
          ...boltDefinition,
          levels: boltDefinition.levels.map((level) =>
            level.level === 2 ? { ...level, attackIntervalTicks: 9 } : level,
          ),
        },
      },
    });
    const upgradedTower = buildTowerState(1, "B1", {
      level: 2,
      nextAttackTick: 5,
    });
    const enemy = buildEnemyState(2, {
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        tick: 5,
        towers: { [upgradedTower.id]: upgradedTower },
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.state.towers[upgradedTower.id]?.nextAttackTick).toBe(14);
  });

  it("reduces Light Damage by Armor while applying at least one damage", () => {
    const baseContent = buildGameContent();
    const armoredDefinition = baseContent.enemies[FIXTURE_IDS.enemyTypes.armored]!;
    const content = buildGameContent({
      enemies: {
        ...baseContent.enemies,
        [armoredDefinition.id]: {
          ...armoredDefinition,
          lightDamageArmor: 6,
        },
      },
    });
    const tower = buildTowerState(1, "B1");
    const armoredEnemy = buildEnemyState(2, {
      enemyTypeId: FIXTURE_IDS.enemyTypes.armored,
      health: 40,
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        towers: { [tower.id]: tower },
        enemies: { [armoredEnemy.id]: armoredEnemy },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.state.enemies[armoredEnemy.id]?.health).toBe(36);
    expect(result.events[1]).toMatchObject({
      type: "enemyDamaged",
      damageType: "light",
      damageApplied: 4,
      healthAfter: 36,
    });
  });

  it("floors Armor-reduced Light Damage at one", () => {
    const baseContent = buildGameContent();
    const armoredDefinition = baseContent.enemies[FIXTURE_IDS.enemyTypes.armored]!;
    const content = buildGameContent({
      enemies: {
        ...baseContent.enemies,
        [armoredDefinition.id]: {
          ...armoredDefinition,
          lightDamageArmor: 20,
        },
      },
    });
    const tower = buildTowerState(1, "B1");
    const armoredEnemy = buildEnemyState(2, {
      enemyTypeId: FIXTURE_IDS.enemyTypes.armored,
      health: 40,
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        towers: { [tower.id]: tower },
        enemies: { [armoredEnemy.id]: armoredEnemy },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.state.enemies[armoredEnemy.id]?.health).toBe(39);
    expect(result.events[1]).toMatchObject({
      type: "enemyDamaged",
      damageType: "light",
      damageApplied: 1,
      healthAfter: 39,
    });
  });

  it("applies full Heavy Damage regardless of Armor", () => {
    const content = buildGameContent();
    const cannon = buildTowerState(1, "B1", {
      towerTypeId: FIXTURE_IDS.towerTypes.cannon,
    });
    const armoredEnemy = buildEnemyState(2, {
      enemyTypeId: FIXTURE_IDS.enemyTypes.armored,
      health: 40,
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        towers: { [cannon.id]: cannon },
        enemies: { [armoredEnemy.id]: armoredEnemy },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.state.enemies[armoredEnemy.id]?.health).toBe(25);
    expect(result.events[1]).toMatchObject({
      type: "enemyDamaged",
      damageType: "heavy",
      damageApplied: 15,
      healthAfter: 25,
    });
  });

  it("snapshots Cannon victims on the inclusive Splash Radius and damages by spawn ID", () => {
    const content = buildGameContent();
    const cannon = buildTowerState(1, "B1", {
      towerTypeId: FIXTURE_IDS.towerTypes.cannon,
    });
    const earlierSpawn = buildEnemyState(2, {
      health: 20,
      pathProgressUnits: 20 * content.pathProgressUnitsPerPixel,
    });
    const target = buildEnemyState(3, {
      health: 20,
      pathProgressUnits: 30 * content.pathProgressUnitsPerPixel,
    });
    const outsideSplash = buildEnemyState(4, {
      health: 20,
      pathProgressUnits: 20 * content.pathProgressUnitsPerPixel - 1,
    });
    const state = buildGameState(
      {
        towers: { [cannon.id]: cannon },
        enemies: {
          [target.id]: target,
          [earlierSpawn.id]: earlierSpawn,
          [outsideSplash.id]: outsideSplash,
        },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.state.enemies[earlierSpawn.id]?.health).toBe(5);
    expect(result.state.enemies[target.id]?.health).toBe(5);
    expect(result.state.enemies[outsideSplash.id]?.health).toBe(20);
    expect(result.events).toEqual([
      {
        type: "towerAttacked",
        tick: 0,
        towerId: 1,
        targetEnemyId: 3,
        damageType: "heavy",
        victimEnemyIds: [2, 3],
      },
      {
        type: "enemyDamaged",
        tick: 0,
        enemyId: 2,
        towerId: 1,
        damageType: "heavy",
        damageApplied: 15,
        healthAfter: 5,
      },
      {
        type: "enemyDamaged",
        tick: 0,
        enemyId: 3,
        towerId: 1,
        damageType: "heavy",
        damageApplied: 15,
        healthAfter: 5,
      },
    ]);
  });

  it("removes a destroyed Enemy immediately and grants its Reward exactly once without overkill", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1");
    const enemy = buildEnemyState(2, {
      health: 5,
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        currency: 100,
        towers: { [tower.id]: tower },
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.state.enemies[enemy.id]).toBeUndefined();
    expect(result.state.currency).toBe(105);
    expect(result.events).toEqual([
      {
        type: "towerAttacked",
        tick: 0,
        towerId: 1,
        targetEnemyId: 2,
        damageType: "light",
        victimEnemyIds: [2],
      },
      {
        type: "enemyDamaged",
        tick: 0,
        enemyId: 2,
        towerId: 1,
        damageType: "light",
        damageApplied: 5,
        healthAfter: 0,
      },
      {
        type: "enemyDestroyed",
        tick: 0,
        enemyId: 2,
        towerId: 1,
        reward: 5,
        currencyAfter: 105,
      },
    ]);

    const repeatedResolution = resolveTowerAttacks(result.state, content);

    expect(repeatedResolution.state.currency).toBe(105);
    expect(repeatedResolution.events).toEqual([]);
  });

  it("processes Towers by Build Pad ID and retargets after an earlier Tower destroys an Enemy", () => {
    const content = buildGameContent();
    const towerOnB2 = buildTowerState(1, "B2");
    const towerOnB1 = buildTowerState(2, "B1");
    const towerOnB3 = buildTowerState(5, "B3");
    const frontmostEnemy = buildEnemyState(3, {
      health: 10,
      pathProgressUnits: 40 * content.pathProgressUnitsPerPixel,
    });
    const rearEnemy = buildEnemyState(4, {
      health: 10,
      pathProgressUnits: 20 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        currency: 0,
        towers: {
          [towerOnB2.id]: towerOnB2,
          [towerOnB1.id]: towerOnB1,
          [towerOnB3.id]: towerOnB3,
        },
        enemies: {
          [frontmostEnemy.id]: frontmostEnemy,
          [rearEnemy.id]: rearEnemy,
        },
      },
      content,
    );

    const result = resolveTowerAttacks(state, content);

    expect(result.events.filter(({ type }) => type === "towerAttacked")).toEqual([
      {
        type: "towerAttacked",
        tick: 0,
        towerId: 2,
        targetEnemyId: 3,
        damageType: "light",
        victimEnemyIds: [3],
      },
      {
        type: "towerAttacked",
        tick: 0,
        towerId: 1,
        targetEnemyId: 4,
        damageType: "light",
        victimEnemyIds: [4],
      },
    ]);
    expect(result.state.enemies).toEqual({});
    expect(result.state.currency).toBe(10);
  });

  it("fails fast when an eligible Tower references unknown combat stats", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1", { towerTypeId: "missing-tower-type" });
    const state = buildGameState({ towers: { [tower.id]: tower } }, content);

    expect(() => resolveTowerAttacks(state, content)).toThrow(
      "Tower 1 references unknown Tower type or level missing-tower-type:1.",
    );
  });

  it("fails fast when a Target references an unknown Enemy type", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1");
    const enemy = buildEnemyState(2, {
      enemyTypeId: "missing-enemy-type",
      pathProgressUnits: 10 * content.pathProgressUnitsPerPixel,
    });
    const state = buildGameState(
      {
        towers: { [tower.id]: tower },
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    expect(() => resolveTowerAttacks(state, content)).toThrow(
      "Enemy 2 references unknown Enemy type missing-enemy-type.",
    );
  });
});
