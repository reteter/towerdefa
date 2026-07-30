// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import {
  measureAppShellLayout,
  verifyAppShellLayout,
  type LayoutRectangle,
} from "../../src/ui/Layout.ts";

const rectangle = (left: number, top: number, width: number, height: number): LayoutRectangle => ({
  left,
  top,
  width,
  height,
});

describe("app shell layout contract", () => {
  it("fits a 960 × 540 playfield and every required control without overlap at 1280 × 720", () => {
    const shell = document.createElement("main");
    const playfield = document.createElement("section");
    const panel = document.createElement("aside");
    const firstControl = document.createElement("button");
    const secondControl = document.createElement("button");
    const controls = [firstControl, secondControl];
    const boxes = new Map<HTMLElement, LayoutRectangle>([
      [shell, rectangle(0, 0, 1280, 720)],
      [playfield, rectangle(0, 0, 960, 540)],
      [panel, rectangle(976, 0, 304, 720)],
      [firstControl, rectangle(984, 16, 136, 36)],
      [secondControl, rectangle(1128, 16, 136, 36)],
    ]);
    for (const [element, box] of boxes) {
      Object.defineProperty(element, "getBoundingClientRect", { value: () => box });
    }

    expect(measureAppShellLayout(shell, playfield, panel, controls)).toBe(true);
    expect(
      verifyAppShellLayout({
        viewport: rectangle(0, 0, 1280, 720),
        playfield: rectangle(0, 0, 960, 540),
        controlPanel: rectangle(900, 0, 304, 720),
        requiredControls: [],
      }),
    ).toBe(false);
  });
});
