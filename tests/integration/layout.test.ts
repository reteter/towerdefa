// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import {
  applyAppShellLayout,
  CONTROL_PANEL_WIDTH,
  LAYOUT_CUSTOM_PROPERTIES,
  measureAppShellLayout,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
  SHELL_GAP,
  verifyAppShellLayout,
  type LayoutRectangle,
} from "../../src/ui/Layout.ts";
import { DomUi } from "../../src/ui/DomUi.ts";
import { createUiViewModel } from "../../src/ui/UiViewModel.ts";
import {
  createApplicationActionCapabilities,
  type ApplicationSnapshot,
  type GameApp,
} from "../../src/app/ports.ts";
import { gameContent } from "../../src/content/gameContent.ts";
import { createGame, createGameView } from "../../src/simulation/public.ts";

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
    const snapshot: ApplicationSnapshot = {
      game: createGameView(createGame(gameContent), gameContent),
      pauseStatus: "active",
      selectedBuildPadId: "B1",
      actionCapabilities: createApplicationActionCapabilities("preparation", "active"),
    };
    const app: GameApp = {
      getSnapshot: () => snapshot,
      dispatch: () => undefined,
      subscribe: () => () => undefined,
    };
    shell.append(playfield);
    document.body.append(shell);
    const ui = new DomUi({
      mount: shell,
      app,
      toViewModel: (next) => createUiViewModel({ ...next, content: gameContent }),
    });
    applyAppShellLayout(shell);
    const controls = [...ui.element.querySelectorAll<HTMLButtonElement>("button")];
    const boxes = new Map<HTMLElement, LayoutRectangle>([
      [shell, rectangle(0, 0, 1280, 720)],
      [playfield, rectangle(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT)],
      [ui.element, rectangle(PLAYFIELD_WIDTH + SHELL_GAP, 0, CONTROL_PANEL_WIDTH, 720)],
    ]);
    controls.forEach((control, index) =>
      boxes.set(
        control,
        rectangle(984 + (index % 2) * 144, 16 + Math.floor(index / 2) * 44, 136, 36),
      ),
    );
    for (const [element, box] of boxes) {
      Object.defineProperty(element, "getBoundingClientRect", { value: () => box });
    }

    expect(controls).toHaveLength(15);
    expect(shell.style.getPropertyValue(LAYOUT_CUSTOM_PROPERTIES.playfieldWidth)).toBe(
      `${PLAYFIELD_WIDTH}px`,
    );
    expect(shell.style.getPropertyValue(LAYOUT_CUSTOM_PROPERTIES.controlPanelWidth)).toBe(
      `${CONTROL_PANEL_WIDTH}px`,
    );
    expect(measureAppShellLayout(shell, playfield, ui.element, controls)).toBe(true);
    expect(
      verifyAppShellLayout({
        viewport: rectangle(0, 0, 1280, 720),
        playfield: rectangle(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT),
        controlPanel: rectangle(PLAYFIELD_WIDTH + SHELL_GAP - 1, 0, CONTROL_PANEL_WIDTH, 720),
        requiredControls: [],
      }),
    ).toBe(false);
    ui.dispose();
  });
});
