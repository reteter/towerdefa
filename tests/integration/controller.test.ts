import { describe, expect, it, vi } from "vitest";

import type {
  FrameCallback,
  FrameScheduler,
  TimeSource,
} from "../../src/app/FixedStepClock.ts";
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

    const towerId = builtSnapshot.game.towers[0]?.id;
    expect(towerId).toBeDefined();
    controller.dispatch({ type: "upgradeTower", towerId: towerId ?? -1 });
    controller.advanceTicks(1);

    expect(controller.getSnapshot().game.towers[0]?.level).toBe(2);
    expect(listener).toHaveBeenCalled();
  });
});
