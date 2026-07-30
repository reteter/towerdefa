// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { bootstrap, type BrowserGame } from "../../src/app/bootstrap.ts";

const context = {
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  strokeRect: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  closePath: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  stroke: vi.fn(),
  fillText: vi.fn(),
  fillStyle: "",
  strokeStyle: "",
  lineWidth: 0,
  font: "",
  textAlign: "left" as CanvasTextAlign,
  textBaseline: "alphabetic" as CanvasTextBaseline,
};

describe("browser bootstrap", () => {
  let game: BrowserGame | undefined;
  let timeMilliseconds = 0;
  let scheduledFrames: FrameRequestCallback[] = [];

  beforeEach(() => {
    document.body.innerHTML = '<main id="app"></main>';
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: 540,
      height: 540,
      left: 0,
      right: 960,
      toJSON: () => ({}),
      top: 0,
      width: 960,
      x: 0,
      y: 0,
    });
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      scheduledFrames.push(callback);
      return scheduledFrames.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
    vi.spyOn(window.performance, "now").mockImplementation(() => timeMilliseconds);
    vi.stubGlobal("devicePixelRatio", 1);
    timeMilliseconds = 0;
    scheduledFrames = [];
  });

  afterEach(() => {
    game?.destroy();
    game = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("composes the browser adapters through the application facade", () => {
    game = bootstrap(window, document);

    const canvas = document.querySelector<HTMLCanvasElement>("canvas");
    expect(document.querySelector(".td-app-shell")).not.toBeNull();
    expect(document.querySelector(".td-ui")).not.toBeNull();
    expect(canvas).not.toBeNull();
    expect(document.querySelectorAll("button[data-pad-id]")).toHaveLength(8);
    expect(context.fillRect).toHaveBeenCalled();

    canvas?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.body.textContent).toContain("Build Pad B1");

    document.querySelector<HTMLButtonElement>("button[data-action='build-bolt']")?.click();
    document.querySelector<HTMLButtonElement>("button[data-action='wave']")?.click();
    advanceFrame(50);
    expect(document.body.textContent).toContain("Defense");
    expect(document.body.textContent).toContain("Bolt Tower");

    document.querySelector<HTMLButtonElement>("button[data-action='upgrade']")?.click();
    advanceFrame(100);
    expect(document.body.textContent).toContain("Level 2");

    document.querySelector<HTMLButtonElement>("button[data-action='pause']")?.click();
    expect(document.querySelector(".td-overlay")?.textContent).toContain("Pause");
    document.querySelector<HTMLButtonElement>(".td-overlay [data-action='primary']")?.click();
    expect(document.querySelector(".td-overlay")?.hasAttribute("hidden")).toBe(true);

    document.querySelector<HTMLButtonElement>("button[data-action='restart']")?.click();
    expect(document.body.textContent).toContain("Preparation");
    expect(document.body.textContent).toContain("240");
  });

  function advanceFrame(nextTimeMilliseconds: number): void {
    timeMilliseconds = nextTimeMilliseconds;
    const callback = scheduledFrames.shift();
    if (callback === undefined) {
      throw new Error("Expected the game clock to schedule an animation frame.");
    }
    callback(nextTimeMilliseconds);
  }
});
