import { describe, expect, it } from "vitest";

import { gameContent } from "../../src/content/gameContent.ts";
import { createGame, createGameView, stepGame } from "../../src/simulation/public.ts";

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
});
