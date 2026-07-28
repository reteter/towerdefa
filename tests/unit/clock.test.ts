import { describe, expect, it } from "vitest";

import {
  FixedStepClock,
  type FrameCallback,
  type FrameScheduler,
  type TimeSource,
} from "../../src/app/FixedStepClock.ts";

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
      | readonly [number, FrameCallback]
      | undefined;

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

describe("FixedStepClock", () => {
  it("steps exactly at 20 Hz from injected elapsed time", () => {
    const timeSource = new FakeTimeSource();
    const scheduler = new FakeFrameScheduler();
    let steps = 0;
    const clock = new FixedStepClock({
      timeSource,
      scheduler,
      onStep: () => {
        steps += 1;
      },
    });

    clock.start();
    timeSource.advance(49);
    scheduler.fireNextFrame();
    expect(steps).toBe(0);

    timeSource.advance(1);
    scheduler.fireNextFrame();
    expect(steps).toBe(1);

    timeSource.advance(100);
    scheduler.fireNextFrame();
    expect(steps).toBe(3);
    expect(scheduler.pendingFrameCount).toBe(1);
  });

  it("bounds accumulated time and drops excess catch-up work", () => {
    const timeSource = new FakeTimeSource();
    const scheduler = new FakeFrameScheduler();
    let steps = 0;
    const clock = new FixedStepClock({
      timeSource,
      scheduler,
      onStep: () => {
        steps += 1;
      },
    });

    clock.start();
    timeSource.advance(10_000);
    scheduler.fireNextFrame();

    expect(steps).toBe(5);
  });

  it("stops scheduling without accumulating paused time", () => {
    const timeSource = new FakeTimeSource();
    const scheduler = new FakeFrameScheduler();
    let steps = 0;
    const clock = new FixedStepClock({
      timeSource,
      scheduler,
      onStep: () => {
        steps += 1;
      },
    });

    clock.start();
    timeSource.advance(25);
    scheduler.fireNextFrame();
    clock.stop();
    expect(scheduler.pendingFrameCount).toBe(0);

    timeSource.advance(10_000);
    clock.start();
    timeSource.advance(25);
    scheduler.fireNextFrame();

    expect(steps).toBe(1);
  });

  it("clears partial elapsed time when reset", () => {
    const timeSource = new FakeTimeSource();
    const scheduler = new FakeFrameScheduler();
    let steps = 0;
    const clock = new FixedStepClock({
      timeSource,
      scheduler,
      onStep: () => {
        steps += 1;
      },
    });

    clock.start();
    timeSource.advance(49);
    scheduler.fireNextFrame();
    clock.reset();
    timeSource.advance(1);
    scheduler.fireNextFrame();

    expect(steps).toBe(0);
  });
});
