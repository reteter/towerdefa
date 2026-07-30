import { describe, expect, it, vi } from "vitest";

import type { FrameCallback, FrameScheduler, TimeSource } from "../../src/app/FixedStepClock.ts";
import { GameController } from "../../src/app/GameController.ts";
import { gameContent } from "../../src/content/gameContent.ts";
import { createGame, createGameView, stepGame } from "../../src/simulation/public.ts";

class FakeTimeSource implements TimeSource {
  now(): number {
    return 0;
  }
}

class FakeFrameScheduler implements FrameScheduler {
  private nextId = 1;
  private readonly callbacks = new Map<number, FrameCallback>();

  requestFrame(callback: FrameCallback): number {
    const id = this.nextId++;
    this.callbacks.set(id, callback);
    return id;
  }

  cancelFrame(id: number): void {
    this.callbacks.delete(id);
  }
}

const createController = () =>
  new GameController({
    content: gameContent,
    simulation: { createGame, createGameView, stepGame },
    timeSource: new FakeTimeSource(),
    scheduler: new FakeFrameScheduler(),
  });

describe("GameController", () => {
  it("publishes defensive deep event snapshots without mutating runtime-owned events", () => {
    const initialState = createGame(gameContent);
    const victimEnemyIds = [2];
    const runtimeEvent = {
      type: "towerAttacked" as const,
      tick: 0,
      towerId: 1,
      targetEnemyId: 2,
      damageType: "light" as const,
      victimEnemyIds,
    };
    const controller = new GameController({
      content: gameContent,
      simulation: {
        createGame: () => initialState,
        createGameView,
        stepGame: () => ({
          state: { ...initialState, tick: 1 },
          events: [runtimeEvent],
        }),
      },
      timeSource: new FakeTimeSource(),
      scheduler: new FakeFrameScheduler(),
    });

    controller.advanceTicks(1);
    const snapshot = controller.getSnapshot();
    const event = snapshot.recentEvents[0];
    expect(event).not.toBe(runtimeEvent);
    expect(Object.isFrozen(event)).toBe(true);
    expect(event?.type).toBe("towerAttacked");
    if (event?.type !== "towerAttacked") {
      throw new Error("Expected Tower attack event.");
    }
    expect(event.victimEnemyIds).not.toBe(victimEnemyIds);
    expect(Object.isFrozen(event.victimEnemyIds)).toBe(true);
    expect(() => {
      (event as { tick: number }).tick = 99;
    }).toThrow(TypeError);
    expect(() => {
      (event.victimEnemyIds as number[]).push(99);
    }).toThrow(TypeError);

    expect(runtimeEvent).toMatchObject({ tick: 0, victimEnemyIds: [2] });
    expect(controller.getSnapshot().recentEvents[0]).toEqual(runtimeEvent);
  });

  it("maps semantic selection, Build Tower, and Upgrade Tower intents through the app facade", () => {
    const controller = createController();
    const listener = vi.fn();
    controller.subscribe(listener);

    controller.dispatch({ type: "selectBuildPad", padId: "B1" });
    controller.dispatch({
      type: "buildTower",
      padId: "B1",
      towerTypeId: "bolt",
    });
    controller.advanceTicks(1);

    const builtSnapshot = controller.getSnapshot();
    expect(builtSnapshot.selectedBuildPadId).toBe("B1");
    expect(builtSnapshot.game.towers).toEqual([
      expect.objectContaining({ padId: "B1", towerTypeId: "bolt", level: 1 }),
    ]);
    expect(builtSnapshot.recentEvents).toEqual(
      expect.arrayContaining([expect.objectContaining({ type: "towerBuilt", padId: "B1" })]),
    );
    expect(builtSnapshot.previousGame?.towers).toEqual([]);
    expect(Object.isFrozen(builtSnapshot.recentEvents)).toBe(true);

    const towerId = builtSnapshot.game.towers[0]?.id;
    expect(towerId).toBeDefined();
    controller.dispatch({ type: "upgradeTower", towerId: towerId ?? -1 });
    controller.advanceTicks(1);

    expect(controller.getSnapshot().game.towers[0]?.level).toBe(2);
    expect(listener).toHaveBeenCalled();
  });

  it("schedules Start Next Wave at an intermission boundary and starts the wave on the following tick", () => {
    const initialState = createGame(gameContent);
    const observedStepGame = vi.fn(stepGame);
    const controller = new GameController({
      content: gameContent,
      simulation: {
        createGame: () => ({
          ...initialState,
          status: "intermission",
          currentWaveIndex: 1,
          wave: {
            elapsedTicks: 0,
            nextEntryIndex: 0,
            intermissionTicksRemaining: 10,
          },
        }),
        createGameView,
        stepGame: observedStepGame,
      },
      timeSource: new FakeTimeSource(),
      scheduler: new FakeFrameScheduler(),
    });

    controller.dispatch({ type: "startNextWave" });
    controller.advanceTicks(1);

    expect(observedStepGame).toHaveBeenLastCalledWith(
      expect.anything(),
      [
        {
          tick: 0,
          sequence: 0,
          command: { type: "startNextWave" },
        },
      ],
      gameContent,
    );
    expect(controller.getSnapshot().game.status).toBe("intermission");

    controller.advanceTicks(1);
    expect(controller.getSnapshot().game.status).toBe("defense");
  });

  it("keeps terminal games immutable through ordinary intents while allowing Restart Game", () => {
    const terminalState = {
      ...createGame(gameContent),
      status: "victory" as const,
    };
    let createGameCalls = 0;
    const observedStepGame = vi.fn(stepGame);
    const controller = new GameController({
      content: gameContent,
      simulation: {
        createGame: () => {
          createGameCalls += 1;
          return createGameCalls === 1 ? terminalState : createGame(gameContent);
        },
        createGameView,
        stepGame: observedStepGame,
      },
      timeSource: new FakeTimeSource(),
      scheduler: new FakeFrameScheduler(),
    });

    controller.dispatch({ type: "selectBuildPad", padId: "B1" });
    controller.dispatch({
      type: "buildTower",
      padId: "B1",
      towerTypeId: "bolt",
    });
    controller.dispatch({ type: "startWave" });

    expect(controller.advanceTicks(1)).toBe(0);
    expect(controller.getSnapshot().selectedBuildPadId).toBeNull();
    expect(observedStepGame).not.toHaveBeenCalled();

    controller.dispatch({ type: "restartGame" });
    expect(controller.getSnapshot()).toMatchObject({
      game: { status: "preparation", tick: 0 },
      pauseStatus: "active",
      selectedBuildPadId: null,
    });
  });

  it("publishes app-owned Pause capabilities and enforces the same selection gate", () => {
    const controller = createController();

    controller.dispatch({ type: "startWave" });
    controller.advanceTicks(1);
    controller.dispatch({ type: "pause" });

    const pausedSnapshot = controller.getSnapshot();
    expect(pausedSnapshot.pauseStatus).toBe("paused");
    expect(pausedSnapshot.actionCapabilities.selectBuildPad).toEqual({
      enabled: false,
      unavailableCause: { type: "paused" },
      disabledReason: "Unavailable during Pause",
    });
    expect(pausedSnapshot.actionCapabilities.resume).toEqual({
      enabled: true,
      unavailableCause: null,
      disabledReason: null,
    });

    controller.dispatch({ type: "selectBuildPad", padId: "B2" });
    expect(controller.getSnapshot().selectedBuildPadId).toBeNull();
  });
});
