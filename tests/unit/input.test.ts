import { describe, expect, it } from "vitest";

import { KeyboardInput } from "../../src/input/KeyboardInput.ts";
import {
  findBuildPadAtPoint,
  mapBuildPadKeyboardToIntent,
  mapPointerToSelectionIntent,
} from "../../src/input/InputMapper.ts";
import { PointerInput } from "../../src/input/PointerInput.ts";
import { createViewport, logicalToCanvasPoint } from "../../src/rendering/viewport.ts";
import type { BuildPadView } from "../../src/simulation/public.ts";

const buildPads: readonly BuildPadView[] = [
  { id: "B1", xPixels: 80, yPixels: 210, towerId: null, buildOptions: [] },
  { id: "B2", xPixels: 250, yPixels: 210, towerId: 1, buildOptions: [] },
  { id: "B3", xPixels: 330, yPixels: 280, towerId: null, buildOptions: [] },
];
const viewport = createViewport({
  logicalWidth: 960,
  logicalHeight: 540,
  cssWidth: 1280,
  cssHeight: 720,
  devicePixelRatio: 2,
});

describe("Build Pad hit-testing", () => {
  it("includes hit edges and resolves stable Build Pad IDs", () => {
    expect(findBuildPadAtPoint(buildPads, { xPixels: 104, yPixels: 210 })).toBe("B1");
    expect(findBuildPadAtPoint(buildPads, { xPixels: 104.1, yPixels: 210 })).toBeNull();
  });

  it("maps projected pointer positions to the same selection intent at any DPR", () => {
    const point = logicalToCanvasPoint({ xPixels: 250, yPixels: 210 }, viewport);
    expect(mapPointerToSelectionIntent(point, viewport, buildPads)).toEqual({
      type: "selectBuildPad",
      padId: "B2",
    });
    expect(mapPointerToSelectionIntent({ xPixels: 0, yPixels: 0 }, viewport, buildPads)).toBeNull();
  });
});

describe("keyboard Build Pad mapping", () => {
  it("navigates every Build Pad with cyclic arrow keys and Home/End", () => {
    expect(mapBuildPadKeyboardToIntent("ArrowRight", buildPads, null)).toEqual({
      type: "selectBuildPad",
      padId: "B1",
    });
    expect(mapBuildPadKeyboardToIntent("ArrowDown", buildPads, "B2")).toEqual({
      type: "selectBuildPad",
      padId: "B3",
    });
    expect(mapBuildPadKeyboardToIntent("ArrowLeft", buildPads, "B1")).toEqual({
      type: "selectBuildPad",
      padId: "B3",
    });
    expect(mapBuildPadKeyboardToIntent("Home", buildPads, "B3")).toEqual({
      type: "selectBuildPad",
      padId: "B1",
    });
    expect(mapBuildPadKeyboardToIntent("End", buildPads, "B1")).toEqual({
      type: "selectBuildPad",
      padId: "B3",
    });
  });

  it("does not map unrelated keys to game actions", () => {
    expect(mapBuildPadKeyboardToIntent("x", buildPads, "B1")).toBeNull();
    expect(mapBuildPadKeyboardToIntent("ArrowRight", [], null)).toBeNull();
  });

  it("dispatches the same semantic selection intent from pointer and keyboard adapters", () => {
    const pointerListeners: Array<(event: { clientX: number; clientY: number }) => void> = [];
    const keyboardListeners: Array<(event: { key: string; preventDefault(): void }) => void> = [];
    const intents: unknown[] = [];
    const pointer = new PointerInput({
      element: {
        addEventListener: (_type, listener) => pointerListeners.push(listener),
        removeEventListener: () => undefined,
        getBoundingClientRect: () => ({ left: 10, top: 20 }),
      },
      getViewport: () => viewport,
      getBuildPads: () => buildPads,
      dispatch: (intent) => intents.push(intent),
    });
    const keyboard = new KeyboardInput({
      element: {
        addEventListener: (_type, listener) => keyboardListeners.push(listener),
        removeEventListener: () => undefined,
      },
      getBuildPads: () => buildPads,
      getSelectedBuildPadId: () => "B1",
      dispatch: (intent) => intents.push(intent),
    });
    pointer.connect();
    keyboard.connect();
    const canvasPoint = logicalToCanvasPoint({ xPixels: 250, yPixels: 210 }, viewport);
    pointerListeners[0]?.({ clientX: canvasPoint.xPixels + 10, clientY: canvasPoint.yPixels + 20 });
    keyboardListeners[0]?.({ key: "ArrowRight", preventDefault: () => undefined });

    expect(intents).toEqual([
      { type: "selectBuildPad", padId: "B2" },
      { type: "selectBuildPad", padId: "B2" },
    ]);
  });
});
