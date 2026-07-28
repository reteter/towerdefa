export type FrameCallback = () => void;
export type FrameRequestId = number;

export interface TimeSource {
  now(): number;
}

export interface FrameScheduler {
  requestFrame(callback: FrameCallback): FrameRequestId;
  cancelFrame(id: FrameRequestId): void;
}

export interface FixedStepClockOptions {
  readonly timeSource: TimeSource;
  readonly scheduler: FrameScheduler;
  readonly onStep: () => void;
  readonly stepMilliseconds?: number;
  readonly maximumAccumulatedMilliseconds?: number;
}

const DEFAULT_STEP_MILLISECONDS = 1_000 / 20;
const DEFAULT_MAXIMUM_ACCUMULATED_MILLISECONDS = 250;

export class FixedStepClock {
  private readonly timeSource: TimeSource;
  private readonly scheduler: FrameScheduler;
  private readonly onStep: () => void;
  private readonly stepMilliseconds: number;
  private readonly maximumAccumulatedMilliseconds: number;
  private accumulatedMilliseconds = 0;
  private lastTimeMilliseconds: number | null = null;
  private scheduledFrameId: FrameRequestId | null = null;
  private running = false;

  constructor(options: FixedStepClockOptions) {
    this.timeSource = options.timeSource;
    this.scheduler = options.scheduler;
    this.onStep = options.onStep;
    this.stepMilliseconds = options.stepMilliseconds ?? DEFAULT_STEP_MILLISECONDS;
    this.maximumAccumulatedMilliseconds =
      options.maximumAccumulatedMilliseconds ?? DEFAULT_MAXIMUM_ACCUMULATED_MILLISECONDS;

    if (!Number.isFinite(this.stepMilliseconds) || this.stepMilliseconds <= 0) {
      throw new Error("Fixed-step duration must be a positive finite number.");
    }

    if (
      !Number.isFinite(this.maximumAccumulatedMilliseconds) ||
      this.maximumAccumulatedMilliseconds < this.stepMilliseconds
    ) {
      throw new Error("Maximum accumulated time must cover at least one fixed step.");
    }
  }

  start(): void {
    if (this.running) {
      return;
    }

    this.running = true;
    this.lastTimeMilliseconds = this.timeSource.now();
    this.scheduleNextFrame();
  }

  stop(): void {
    if (!this.running) {
      return;
    }

    this.running = false;
    this.lastTimeMilliseconds = null;

    if (this.scheduledFrameId !== null) {
      this.scheduler.cancelFrame(this.scheduledFrameId);
      this.scheduledFrameId = null;
    }
  }

  reset(): void {
    this.accumulatedMilliseconds = 0;
    this.lastTimeMilliseconds = this.running ? this.timeSource.now() : null;
  }

  isRunning(): boolean {
    return this.running;
  }

  private scheduleNextFrame(): void {
    this.scheduledFrameId = this.scheduler.requestFrame(() => {
      this.scheduledFrameId = null;
      this.onFrame();
    });
  }

  private onFrame(): void {
    if (!this.running || this.lastTimeMilliseconds === null) {
      return;
    }

    const nowMilliseconds = this.timeSource.now();
    const elapsedMilliseconds = Math.max(0, nowMilliseconds - this.lastTimeMilliseconds);
    this.lastTimeMilliseconds = nowMilliseconds;
    this.accumulatedMilliseconds = Math.min(
      this.maximumAccumulatedMilliseconds,
      this.accumulatedMilliseconds + elapsedMilliseconds,
    );

    while (this.running && this.accumulatedMilliseconds >= this.stepMilliseconds) {
      this.accumulatedMilliseconds -= this.stepMilliseconds;
      this.onStep();
    }

    if (this.running) {
      this.scheduleNextFrame();
    }
  }
}
