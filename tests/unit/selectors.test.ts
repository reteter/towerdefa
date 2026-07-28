import { describe, expect, it } from "vitest";

import { gameContent } from "../../src/content/gameContent.ts";
import {
  createGame,
  createGameView,
  stepGame,
  type GameState,
} from "../../src/simulation/public.ts";

describe("createGameView", () => {
  it("projects the canonical game into an immutable read view", () => {
    const state = createGame(gameContent);

    const view = createGameView(state, gameContent);

    expect(view).toMatchObject({
      tick: 0,
      status: "preparation",
      currency: 240,
      baseHealth: 20,
      currentWaveIndex: 0,
      totalWaveCount: 5,
      pendingEnemyCount: 10,
      activeEnemyCount: 0,
      intermissionTicksRemaining: 0,
      map: gameContent.map,
      towers: [],
      enemies: [],
    });
    expect(view.buildPads.map(({ id, towerId }) => ({ id, towerId }))).toEqual([
      { id: "B1", towerId: null },
      { id: "B2", towerId: null },
      { id: "B3", towerId: null },
      { id: "B4", towerId: null },
      { id: "B5", towerId: null },
      { id: "B6", towerId: null },
      { id: "B7", towerId: null },
      { id: "B8", towerId: null },
    ]);
    expect(Object.isFrozen(view)).toBe(true);
    expect(Object.isFrozen(view.buildPads)).toBe(true);
    expect(Object.isFrozen(view.buildPads[0])).toBe(true);
  });

  it("projects current Tower stats and Active Enemy path geometry in stable order", () => {
    const initialState = createGame(gameContent);
    const { state } = stepGame(
      initialState,
      [
        {
          tick: initialState.tick,
          sequence: 1,
          command: { type: "buildTower", padId: "B3", towerTypeId: "cannon" },
        },
        {
          tick: initialState.tick,
          sequence: 2,
          command: { type: "startWave" },
        },
      ],
      gameContent,
    );

    const view = createGameView(state, gameContent);

    expect(view.buildPads.find(({ id }) => id === "B3")?.towerId).toBe(1);
    expect(view.towers).toEqual([
      {
        id: 1,
        padId: "B3",
        towerTypeId: "cannon",
        name: "Cannon Tower",
        level: 1,
        damageType: "heavy",
        damage: 60,
        attackIntervalTicks: 20,
        rangePixels: 200,
        splashRadiusPixels: 80,
        nextAttackTick: 0,
        upgrade: {
          upgradeCost: 100,
          affordable: true,
          maximumLevel: false,
          capability: { enabled: true, rejectionReason: null },
        },
      },
    ]);
    expect(view.enemies).toEqual([
      {
        id: 2,
        enemyTypeId: "grunt",
        name: "Grunt",
        health: 100,
        maxHealth: 100,
        pathProgressUnits: 48,
        position: { xPixels: -27.6, yPixels: 300 },
      },
    ]);
    expect(view.pendingEnemyCount).toBe(9);
    expect(view.activeEnemyCount).toBe(1);
    expect(Object.isFrozen(view.towers[0])).toBe(true);
    expect(Object.isFrozen(view.enemies[0]?.position)).toBe(true);
    expect(initialState.towers).toEqual({});
    expect(initialState.enemies).toEqual({});
  });

  it("orders Tower views by Build Pad and Enemy views by Spawn ID", () => {
    const initialState = createGame(gameContent);
    const state: GameState = {
      ...initialState,
      tick: 12,
      status: "defense",
      nextEntityId: 5,
      currentWaveIndex: 1,
      wave: {
        elapsedTicks: 10,
        nextEntryIndex: 4,
        intermissionTicksRemaining: 0,
      },
      towers: {
        3: {
          id: 3,
          padId: "B5",
          towerTypeId: "cannon",
          level: 2,
          nextAttackTick: 30,
        },
        1: {
          id: 1,
          padId: "B2",
          towerTypeId: "bolt",
          level: 3,
          nextAttackTick: 15,
        },
      },
      enemies: {
        4: {
          id: 4,
          enemyTypeId: "runner",
          health: 30,
          pathProgressUnits: 120,
        },
        2: {
          id: 2,
          enemyTypeId: "grunt",
          health: 90,
          pathProgressUnits: 60,
        },
      },
    };

    const view = createGameView(state, gameContent);

    expect(
      view.towers.map(({ id, padId, damage, rangePixels }) => ({ id, padId, damage, rangePixels })),
    ).toEqual([
      { id: 1, padId: "B2", damage: 28, rangePixels: 175 },
      { id: 3, padId: "B5", damage: 50, rangePixels: 145 },
    ]);
    expect(view.enemies.map(({ id, pathProgressUnits }) => ({ id, pathProgressUnits }))).toEqual([
      { id: 2, pathProgressUnits: 60 },
      { id: 4, pathProgressUnits: 120 },
    ]);
    expect(view.pendingEnemyCount).toBe(12);
    expect(view.activeEnemyCount).toBe(2);
    expect(Object.isFrozen(view.towers)).toBe(true);
    expect(Object.isFrozen(view.enemies)).toBe(true);
  });

  it("projects authoritative Build, Upgrade, and Wave capabilities into the immutable read view", () => {
    const initialState = createGame(gameContent);
    const tower = {
      id: 1,
      padId: "B2",
      towerTypeId: "bolt",
      level: 1,
      nextAttackTick: 0,
    } as const;
    const exactCostView = createGameView(
      {
        ...initialState,
        currency: 80,
        nextEntityId: 2,
        towers: { [tower.id]: tower },
      },
      gameContent,
    );
    const oneShortView = createGameView(
      {
        ...initialState,
        currency: 69,
        nextEntityId: 2,
        towers: { [tower.id]: tower },
      },
      gameContent,
    );

    expect(exactCostView.buildPads.find(({ id }) => id === "B1")?.buildOptions).toEqual([
      {
        towerTypeId: "bolt",
        buildCost: 80,
        affordable: true,
        capability: { enabled: true, rejectionReason: null },
      },
      {
        towerTypeId: "cannon",
        buildCost: 140,
        affordable: false,
        capability: {
          enabled: false,
          rejectionReason: {
            type: "insufficientCurrency",
            requiredCurrency: 140,
            availableCurrency: 80,
          },
        },
      },
    ]);
    expect(exactCostView.towers[0]?.upgrade).toEqual({
      upgradeCost: 70,
      affordable: true,
      maximumLevel: false,
      capability: { enabled: true, rejectionReason: null },
    });
    expect(oneShortView.towers[0]?.upgrade).toEqual({
      upgradeCost: 70,
      affordable: false,
      maximumLevel: false,
      capability: {
        enabled: false,
        rejectionReason: {
          type: "insufficientCurrency",
          requiredCurrency: 70,
          availableCurrency: 69,
        },
      },
    });
    expect(exactCostView.waveAction).toEqual({
      type: "startWave",
      capability: { enabled: true, rejectionReason: null },
    });
    expect(Object.isFrozen(exactCostView.buildPads[0]?.buildOptions)).toBe(true);
    expect(Object.isFrozen(exactCostView.towers[0]?.upgrade)).toBe(true);
    expect(Object.isFrozen(exactCostView.waveAction)).toBe(true);
  });
});
