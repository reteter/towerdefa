import { describe, expect, it } from "vitest";

import type { GameContent, TowerLevelDefinition } from "../../src/content/schema.ts";

const fixtureContent = {
  tickRate: 20,
  pathProgressUnitsPerPixel: 20,
  map: {
    id: "fixture-map",
    widthPixels: 960,
    heightPixels: 540,
    pathCorridorWidthPixels: 44,
    path: {
      points: [
        { xPixels: -30, yPixels: 300 },
        { xPixels: 930, yPixels: 300 },
      ],
      lengthPixels: 960,
    },
    buildPads: [{ id: "B1", xPixels: 80, yPixels: 210 }],
  },
  towers: {
    bolt: {
      id: "bolt",
      name: "Bolt Tower",
      roleLabel: "Fast single-target damage",
      damageType: "light",
      buildCost: 80,
      levels: [
        {
          level: 1,
          upgradeCostFromPreviousLevel: null,
          damage: 12,
          attackIntervalTicks: 10,
          rangePixels: 150,
          splashRadiusPixels: null,
        },
        {
          level: 2,
          upgradeCostFromPreviousLevel: 70,
          damage: 18,
          attackIntervalTicks: 9,
          rangePixels: 160,
          splashRadiusPixels: null,
        },
        {
          level: 3,
          upgradeCostFromPreviousLevel: 110,
          damage: 28,
          attackIntervalTicks: 8,
          rangePixels: 175,
          splashRadiusPixels: null,
        },
      ],
    },
  },
  enemies: {
    grunt: {
      id: "grunt",
      name: "Grunt",
      maxHealth: 100,
      speedPixelsPerSecond: 48,
      reward: 10,
      leakDamage: 1,
      lightDamageArmor: 0,
    },
  },
  waves: [
    {
      id: "wave-1",
      entries: [{ spawnTick: 0, enemyTypeId: "grunt" }],
    },
  ],
  economy: {
    startingCurrency: 240,
    startingBaseHealth: 20,
  },
} as const satisfies GameContent;

describe("content public contract", () => {
  it("accepts immutable content with explicit integer units and stable string IDs", () => {
    expect(fixtureContent.tickRate).toBe(20);
    expect(fixtureContent.map.pathCorridorWidthPixels).toBe(44);
    expect(fixtureContent.map.buildPads[0]?.id).toBe("B1");
    expect(fixtureContent.waves[0]?.entries[0]?.spawnTick).toBe(0);
  });

  it("rejects a non-canonical simulation rate at compile time", () => {
    const wrongTickRate = { ...fixtureContent, tickRate: 60 } as const;

    // @ts-expect-error GameContent fixes the deterministic simulation at 20 Hz.
    const invalidContent: GameContent = wrongTickRate;

    expect(invalidContent.tickRate).toBe(60);
  });

  it("makes each Tower Level entry cost unambiguous", () => {
    expect(
      fixtureContent.towers.bolt.levels.map((level) => level.upgradeCostFromPreviousLevel),
    ).toEqual([null, 70, 110]);

    const legacyLevel = {
      level: 2,
      upgradeCost: 70,
      damage: 18,
      attackIntervalTicks: 9,
      rangePixels: 160,
      splashRadiusPixels: null,
    } as const;

    // @ts-expect-error The legacy field does not satisfy the public Tower Level contract.
    const invalidLevel: TowerLevelDefinition = legacyLevel;

    expect(legacyLevel.upgradeCost).toBe(70);
    expect(invalidLevel.level).toBe(2);
  });
});
