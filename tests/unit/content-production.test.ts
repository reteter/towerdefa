import { describe, expect, it } from "vitest";

import { enemyDefinitions } from "../../src/content/enemies/enemyDefinitions.ts";
import { gameContent } from "../../src/content/gameContent.ts";
import { firstMap } from "../../src/content/maps/firstMap.ts";
import { towerDefinitions } from "../../src/content/towers/towerDefinitions.ts";
import { waveDefinitions } from "../../src/content/waves/waveDefinitions.ts";

describe("production content", () => {
  function enemyById(enemyTypeId: string) {
    return Object.values(enemyDefinitions).find((enemy) => enemy.id === enemyTypeId)!;
  }

  it("provides the exact immutable production Map", () => {
    expect(firstMap).toEqual({
      id: "first-map",
      widthPixels: 960,
      heightPixels: 540,
      pathCorridorWidthPixels: 44,
      path: {
        points: [
          { xPixels: -30, yPixels: 300 },
          { xPixels: 140, yPixels: 300 },
          { xPixels: 140, yPixels: 120 },
          { xPixels: 400, yPixels: 120 },
          { xPixels: 400, yPixels: 430 },
          { xPixels: 680, yPixels: 430 },
          { xPixels: 680, yPixels: 220 },
          { xPixels: 930, yPixels: 220 },
        ],
        lengthPixels: 1660,
      },
      buildPads: [
        { id: "B1", xPixels: 80, yPixels: 210 },
        { id: "B2", xPixels: 250, yPixels: 210 },
        { id: "B3", xPixels: 330, yPixels: 280 },
        { id: "B4", xPixels: 490, yPixels: 350 },
        { id: "B5", xPixels: 550, yPixels: 500 },
        { id: "B6", xPixels: 610, yPixels: 310 },
        { id: "B7", xPixels: 760, yPixels: 330 },
        { id: "B8", xPixels: 820, yPixels: 150 },
      ],
    });
    expect(Object.isFrozen(firstMap)).toBe(true);
    expect(Object.isFrozen(firstMap.path.points)).toBe(true);
    expect(Object.isFrozen(firstMap.buildPads[0])).toBe(true);
  });

  it("provides the exact immutable Tower and Enemy definitions", () => {
    expect(towerDefinitions).toEqual({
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
            damage: 25,
            attackIntervalTicks: 7,
            rangePixels: 220,
            splashRadiusPixels: null,
          },
          {
            level: 2,
            upgradeCostFromPreviousLevel: 70,
            damage: 38,
            attackIntervalTicks: 6,
            rangePixels: 230,
            splashRadiusPixels: null,
          },
          {
            level: 3,
            upgradeCostFromPreviousLevel: 110,
            damage: 55,
            attackIntervalTicks: 5,
            rangePixels: 240,
            splashRadiusPixels: null,
          },
        ],
      },
      cannon: {
        id: "cannon",
        name: "Cannon Tower",
        roleLabel: "Slower area damage; ignores armor",
        damageType: "heavy",
        buildCost: 140,
        levels: [
          {
            level: 1,
            upgradeCostFromPreviousLevel: null,
            damage: 60,
            attackIntervalTicks: 20,
            rangePixels: 200,
            splashRadiusPixels: 80,
          },
          {
            level: 2,
            upgradeCostFromPreviousLevel: 100,
            damage: 85,
            attackIntervalTicks: 18,
            rangePixels: 220,
            splashRadiusPixels: 95,
          },
          {
            level: 3,
            upgradeCostFromPreviousLevel: 150,
            damage: 120,
            attackIntervalTicks: 16,
            rangePixels: 240,
            splashRadiusPixels: 110,
          },
        ],
      },
    });
    expect(enemyDefinitions).toEqual({
      grunt: {
        id: "grunt",
        name: "Grunt",
        maxHealth: 100,
        speedPixelsPerSecond: 48,
        reward: 10,
        leakDamage: 1,
        lightDamageArmor: 0,
      },
      runner: {
        id: "runner",
        name: "Runner",
        maxHealth: 60,
        speedPixelsPerSecond: 78,
        reward: 8,
        leakDamage: 1,
        lightDamageArmor: 0,
      },
      armored: {
        id: "armored",
        name: "Armored Enemy",
        maxHealth: 300,
        speedPixelsPerSecond: 30,
        reward: 25,
        leakDamage: 3,
        lightDamageArmor: 6,
      },
    });
    expect(Object.isFrozen(towerDefinitions.bolt.levels[0])).toBe(true);
    expect(Object.isFrozen(enemyDefinitions.armored)).toBe(true);
  });

  it("assembles the immutable production economy and fixed-point rates", () => {
    expect(gameContent.tickRate).toBe(20);
    expect(gameContent.pathProgressUnitsPerPixel).toBe(20);
    expect(gameContent.economy).toEqual({
      startingCurrency: 240,
      startingBaseHealth: 20,
    });
    expect(gameContent.map).toBe(firstMap);
    expect(gameContent.towers).toBe(towerDefinitions);
    expect(gameContent.enemies).toBe(enemyDefinitions);
    expect(Object.isFrozen(gameContent)).toBe(true);
    expect(Object.isFrozen(gameContent.economy)).toBe(true);
  });

  it("provides five fully expanded Wave schedules in stable content order", () => {
    const schedules = waveDefinitions.map((wave) =>
      wave.entries.map((entry) => `${entry.spawnTick}:${entry.enemyTypeId}`).join(","),
    );

    expect(schedules).toEqual([
      "0:grunt,28:grunt,56:grunt,84:grunt,112:grunt,140:grunt,168:grunt,196:grunt,224:grunt,252:grunt",
      "0:runner,15:runner,30:runner,40:grunt,45:runner,60:runner,75:runner,90:runner,90:grunt,105:runner,120:runner,135:runner,140:grunt,150:runner,165:runner,190:grunt",
      "0:armored,10:grunt,35:grunt,60:grunt,85:grunt,100:armored,110:grunt,135:grunt,160:grunt,185:grunt,200:armored,210:grunt,235:grunt,260:grunt,285:grunt,300:armored,400:armored",
      "0:runner,7:runner,14:runner,21:runner,30:grunt,44:grunt,80:armored,100:runner,107:runner,114:runner,121:runner,130:grunt,144:grunt,180:armored,200:runner,207:runner,214:runner,221:runner,230:grunt,244:grunt,280:armored,300:runner,307:runner,314:runner,321:runner,330:grunt,344:grunt,380:armored",
      "0:armored,6:runner,12:grunt,18:runner,30:runner,36:grunt,80:armored,86:runner,92:grunt,98:runner,110:runner,116:grunt,160:armored,166:runner,172:grunt,178:runner,190:runner,196:grunt,240:armored,246:runner,252:grunt,258:runner,270:runner,276:grunt,320:armored,326:runner,332:grunt,338:runner,350:runner,356:grunt,400:armored,406:runner,412:grunt,418:runner,430:runner,436:grunt",
    ]);
    expect(waveDefinitions.map((wave) => wave.entries.length)).toEqual([10, 16, 17, 28, 36]);
    expect(
      waveDefinitions.map((wave) =>
        wave.entries.reduce((total, entry) => total + enemyById(entry.enemyTypeId).maxHealth, 0),
      ),
    ).toEqual([1000, 1120, 2700, 2960, 4080]);
    expect(
      waveDefinitions.map((wave) =>
        wave.entries.reduce((total, entry) => total + enemyById(entry.enemyTypeId).reward, 0),
      ),
    ).toEqual([100, 136, 245, 308, 414]);
    expect(Object.isFrozen(waveDefinitions[0]?.entries[0])).toBe(true);
  });
});
