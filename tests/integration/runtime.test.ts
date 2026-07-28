import { describe, expect, it, vi } from "vitest";

import type { FrameCallback, FrameScheduler, TimeSource } from "../../src/app/FixedStepClock.ts";
import { GameRuntime } from "../../src/app/GameRuntime.ts";
import { gameContent } from "../../src/content/gameContent.ts";
import { createGame, stepGame } from "../../src/simulation/public.ts";

class FakeTimeSource implements TimeSource {
  private currentTimeMs = 0;

  now(): number {
    return this.currentTimeMs;
  }

  advance(milliseconds: number): void {
    this.currentTimeMs += milliseconds;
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

  fireNextFrame(): void {
    const entry = this.callbacks.entries().next().value as
      readonly [number, FrameCallback] | undefined;

    if (entry === undefined) {
      throw new Error("No frame is scheduled.");
    }

    const [id, callback] = entry;
    this.callbacks.delete(id);
    callback();
  }

  get pendingFrameCount(): number {
    return this.callbacks.size;
  }
}

const createRuntime = () => {
  const timeSource = new FakeTimeSource();
  const scheduler = new FakeFrameScheduler();
  const runtime = new GameRuntime({
    content: gameContent,
    simulation: { createGame, stepGame },
    timeSource,
    scheduler,
  });

  return { runtime, scheduler, timeSource };
};

describe("GameRuntime", () => {
  it("advances the real simulation once per fixed clock step", () => {
    const { runtime, scheduler, timeSource } = createRuntime();

    runtime.start();
    timeSource.advance(150);
    scheduler.fireNextFrame();

    expect(runtime.getState().tick).toBe(3);
  });

  it("turns commands into uniquely sequenced work for the next tick boundary", () => {
    const { runtime } = createRuntime();

    expect(
      runtime.enqueueCommand({
        type: "buildTower",
        padId: "B1",
        towerTypeId: "bolt",
      }),
    ).toBe(true);
    expect(
      runtime.enqueueCommand({
        type: "buildTower",
        padId: "B1",
        towerTypeId: "cannon",
      }),
    ).toBe(true);
    runtime.advanceTicks(1);

    expect(Object.values(runtime.getState().towers)).toEqual([
      expect.objectContaining({ padId: "B1", towerTypeId: "bolt" }),
    ]);
    expect(runtime.getRecentEvents()).toContainEqual(
      expect.objectContaining({
        type: "commandRejected",
        sequence: 1,
      }),
    );
  });

  it("forwards unavailable Start Next Wave commands for simulation rejection", () => {
    const { runtime } = createRuntime();

    expect(runtime.enqueueCommand({ type: "startNextWave" })).toBe(true);
    runtime.advanceTicks(1);

    expect(runtime.getRecentEvents()).toContainEqual(
      expect.objectContaining({
        type: "commandRejected",
        command: { type: "startNextWave" },
        reason: {
          type: "gameStatusDoesNotAllowCommand",
          status: "preparation",
        },
      }),
    );
  });

  it("pauses only active gameplay, stops scheduling, and never catches up paused time", () => {
    const timeSource = new FakeTimeSource();
    const scheduler = new FakeFrameScheduler();
    const observedStepGame = vi.fn(stepGame);
    const runtime = new GameRuntime({
      content: gameContent,
      simulation: { createGame, stepGame: observedStepGame },
      timeSource,
      scheduler,
    });

    runtime.start();
    expect(runtime.pause()).toBe(false);
    runtime.enqueueCommand({ type: "startWave" });
    runtime.advanceTicks(1);
    expect(runtime.getState().status).toBe("defense");

    expect(runtime.pause()).toBe(true);
    expect(runtime.getPauseStatus()).toBe("paused");
    expect(scheduler.pendingFrameCount).toBe(0);
    expect(
      runtime.enqueueCommand({
        type: "buildTower",
        padId: "B1",
        towerTypeId: "bolt",
      }),
    ).toBe(false);

    const callsBeforePausedTime = observedStepGame.mock.calls.length;
    timeSource.advance(10_000);
    expect(runtime.advanceTicks(10)).toBe(0);
    expect(observedStepGame).toHaveBeenCalledTimes(callsBeforePausedTime);

    expect(runtime.resume()).toBe(true);
    timeSource.advance(50);
    scheduler.fireNextFrame();
    expect(observedStepGame).toHaveBeenCalledTimes(callsBeforePausedTime + 1);
  });

  it("auto-pauses on visibility loss and requires explicit resume", () => {
    const { runtime } = createRuntime();

    runtime.enqueueCommand({ type: "startWave" });
    runtime.advanceTicks(1);

    expect(runtime.handleVisibilityChange(true)).toBe(true);
    expect(runtime.getPauseStatus()).toBe("paused");
    expect(runtime.handleVisibilityChange(false)).toBe(false);
    expect(runtime.getPauseStatus()).toBe("paused");
    expect(runtime.resume()).toBe(true);
  });

  it("restarts from Pause with canonical state and cleared runtime state", () => {
    const { runtime, scheduler } = createRuntime();
    runtime.start();
    runtime.enqueueCommand({ type: "startWave" });
    runtime.advanceTicks(1);
    runtime.enqueueCommand({
      type: "buildTower",
      padId: "B1",
      towerTypeId: "bolt",
    });
    runtime.pause();

    runtime.restart();

    expect(runtime.getState()).toEqual(createGame(gameContent));
    expect(runtime.getPauseStatus()).toBe("active");
    expect(runtime.getRecentEvents()).toEqual([]);
    expect(scheduler.pendingFrameCount).toBe(1);

    runtime.advanceTicks(1);
    expect(Object.values(runtime.getState().towers)).toEqual([]);

    runtime.enqueueCommand({
      type: "buildTower",
      padId: "B1",
      towerTypeId: "bolt",
    });
    runtime.enqueueCommand({
      type: "buildTower",
      padId: "B1",
      towerTypeId: "cannon",
    });
    runtime.advanceTicks(1);
    expect(runtime.getRecentEvents()).toContainEqual(
      expect.objectContaining({ type: "commandRejected", sequence: 1 }),
    );
  });

  it("rejects ordinary commands after a terminal outcome while still allowing restart", () => {
    const timeSource = new FakeTimeSource();
    const scheduler = new FakeFrameScheduler();
    const terminalState = {
      ...createGame(gameContent),
      status: "victory" as const,
    };
    let createGameCalls = 0;
    const observedStepGame = vi.fn(stepGame);
    const runtime = new GameRuntime({
      content: gameContent,
      simulation: {
        createGame: () => {
          createGameCalls += 1;
          return createGameCalls === 1 ? terminalState : createGame(gameContent);
        },
        stepGame: observedStepGame,
      },
      timeSource,
      scheduler,
    });

    expect(runtime.enqueueCommand({ type: "startWave" })).toBe(false);
    expect(runtime.advanceTicks(1)).toBe(0);
    expect(observedStepGame).not.toHaveBeenCalled();

    runtime.restart();
    expect(runtime.getState()).toEqual(createGame(gameContent));
    expect(runtime.getPauseStatus()).toBe("active");
  });
});
