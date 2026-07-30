// @vitest-environment jsdom

import "../../src/styles/main.css";

import { describe, expect, it } from "vitest";

import {
  applyAppShellLayout,
  APP_SHELL_CLASS,
  CONTROL_PANEL_WIDTH,
  LAYOUT_CUSTOM_PROPERTIES,
  measureAppShellLayout,
  PLAYFIELD_CLASS,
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
import {
  createGame,
  createGameView,
  type GameEvent,
  type GameView,
} from "../../src/simulation/public.ts";

const rectangle = (left: number, top: number, width: number, height: number): LayoutRectangle => ({
  left,
  top,
  width,
  height,
});

const applyDeterministicMeasurements = (
  shell: HTMLElement,
  playfield: HTMLElement,
  controlPanel: HTMLElement,
  controls: readonly HTMLButtonElement[],
): void => {
  const boxes = new Map<HTMLElement, LayoutRectangle>([
    [shell, rectangle(0, 0, 1280, 720)],
    [playfield, rectangle(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT)],
    [controlPanel, rectangle(PLAYFIELD_WIDTH + SHELL_GAP, 0, CONTROL_PANEL_WIDTH, 720)],
  ]);
  controls.forEach((control, index) =>
    boxes.set(
      control,
      rectangle(
        PLAYFIELD_WIDTH + SHELL_GAP + 8 + (index % 2) * 144,
        16 + Math.floor(index / 2) * 44,
        136,
        36,
      ),
    ),
  );
  for (const [element, box] of boxes) {
    Object.defineProperty(element, "getBoundingClientRect", { value: () => box });
  }
};

describe("app shell layout contract", () => {
  it("fits a connected 960 × 540 playfield and every visible DOM UI control at 1280 × 720", () => {
    const shell = document.createElement("main");
    const playfield = document.createElement("section");
    const canvas = document.createElement("canvas");
    const mount = document.createElement("div");
    shell.className = APP_SHELL_CLASS;
    playfield.className = PLAYFIELD_CLASS;
    playfield.append(canvas);
    const futureSnapshotFields: {
      readonly recentEvents: readonly GameEvent[];
      readonly previousGame: GameView | null;
    } = { recentEvents: [], previousGame: null };
    const snapshotFixture = {
      game: createGameView(createGame(gameContent), gameContent),
      ...futureSnapshotFields,
      pauseStatus: "active" as const,
      selectedBuildPadId: "B1" as const,
      actionCapabilities: createApplicationActionCapabilities("preparation", "active"),
    };
    const snapshot: ApplicationSnapshot = snapshotFixture;
    const app: GameApp = {
      getSnapshot: () => snapshot,
      dispatch: () => undefined,
      subscribe: () => () => undefined,
    };
    shell.append(playfield, mount);
    document.body.append(shell);
    const ui = new DomUi({
      mount,
      app,
      toViewModel: (next) => createUiViewModel({ ...next, content: gameContent }),
    });
    applyAppShellLayout(shell);
    const controls = [...ui.element.querySelectorAll<HTMLButtonElement>("button")].filter(
      (control) => control.closest("[hidden]") === null,
    );
    applyDeterministicMeasurements(shell, playfield, ui.element, controls);

    expect(playfield.isConnected).toBe(true);
    expect(canvas.isConnected).toBe(true);
    expect(ui.element.isConnected).toBe(true);
    expect(controls).toHaveLength(13);
    const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]);
    expect(rules.map((rule) => rule.cssText).join("\n")).toContain(".td-app-shell");
    expect(
      rules.some(
        (rule) => rule.cssText.includes(".td-playfield") && rule.cssText.includes("relative"),
      ),
    ).toBe(true);
    expect(
      rules.some((rule) => rule.cssText.includes("html") && rule.cssText.includes("margin: 0")),
    ).toBe(true);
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
        controlPanel: rectangle(PLAYFIELD_WIDTH + SHELL_GAP, 0, CONTROL_PANEL_WIDTH, 720),
        requiredControls: [rectangle(984, 16, 0, 36)],
      }),
    ).toBe(false);
    expect(
      verifyAppShellLayout({
        viewport: rectangle(0, 0, 1280, 720),
        playfield: rectangle(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT),
        controlPanel: rectangle(PLAYFIELD_WIDTH + SHELL_GAP, 0, 0, 720),
        requiredControls: [],
      }),
    ).toBe(false);
    ui.dispose();
  });
});
