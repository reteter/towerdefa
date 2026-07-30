Exit code: 0
Wall time: 0.8 seconds
Output:
// @vitest-environment jsdom

import "../../src/styles/main.css";

import { afterEach, describe, expect, it } from "vitest";

import {
  applyAppShellLayout,
  APP_SHELL_CLASS,
  CONTROL_PANEL_WIDTH,
  measureAppShellLayout,
  PLAYFIELD_CLASS,
  SHELL_GAP,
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

const cssPixels = (element: HTMLElement, property: string): number => {
  const style = getComputedStyle(element);
  const shorthand = property.startsWith("margin-")
    ? "margin"
    : property.startsWith("padding-")
      ? "padding"
      : property;
  const value = style.getPropertyValue(property).trim() || style.getPropertyValue(shorthand).trim();
  const direct = Number.parseFloat(value);
  if (Number.isFinite(direct)) return direct;
  const variable = /^var\((--[^,)]+)(?:,[^)]+)?\)$/.exec(value)?.[1];
  if (variable === undefined) throw new Error(`Expected a pixel value for ${property}.`);
  for (
    let current: HTMLElement | null = element;
    current !== null;
    current = current.parentElement
  ) {
    const resolved = Number.parseFloat(getComputedStyle(current).getPropertyValue(variable));
    if (Number.isFinite(resolved)) return resolved;
  }
  throw new Error(`Expected ${variable} to resolve to pixels.`);
};

const gridTrackPixels = (shell: HTMLElement, track: 0 | 1): number => {
  const value = getComputedStyle(shell).gridTemplateColumns.trim();
  const tracks = value.match(/var\([^)]*\)|minmax\([^)]*\)|\S+/g) ?? [];
  const selected = tracks[track];
  if (selected === undefined) throw new Error("Expected two shell grid tracks.");
  const variable = /--[^,)]+/.exec(selected)?.[0];
  return variable === undefined ? Number.parseFloat(selected) : cssPixels(shell, variable);
};

const rectangle = (left: number, top: number, width: number, height: number): LayoutRectangle => ({
  left,
  top,
  width,
  height,
});

interface Fixture {
  readonly shell: HTMLElement;
  readonly playfield: HTMLElement;
  readonly ui: DomUi;
  readonly controls: readonly HTMLButtonElement[];
  readonly rectangle: (element: HTMLElement) => LayoutRectangle;
}

const createFixture = (): Fixture => {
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
  const controls = [
    ...ui.element.querySelectorAll<HTMLButtonElement>("button[data-pad-id], button[data-action]"),
  ].filter((control) => control.closest("[hidden]") === null);
  const rectangleFor = (element: HTMLElement): LayoutRectangle => {
    const bodyMargin = cssPixels(document.body, "margin-left");
    const shellLeft = bodyMargin;
    const shellTop = cssPixels(document.body, "margin-top");
    const shellWidth = cssPixels(shell, "min-width");
    const shellHeight = cssPixels(shell, "min-height");
    const firstTrack = gridTrackPixels(shell, 0);
    const secondTrack = gridTrackPixels(shell, 1);
    const gap = cssPixels(shell, "gap");
    const panelLeft = shellLeft + firstTrack + gap;
    if (element === shell) return rectangle(shellLeft, shellTop, shellWidth, shellHeight);
    if (element === playfield)
      return rectangle(
        shellLeft,
        shellTop,
        cssPixels(playfield, "width"),
        cssPixels(playfield, "height"),
      );
    if (element === ui.element)
      return rectangle(panelLeft, shellTop, secondTrack, cssPixels(ui.element, "height"));
    const index = controls.indexOf(element as HTMLButtonElement);
    const styledWidth = Number.parseFloat(getComputedStyle(element).width);
    const styledHeight = Number.parseFloat(getComputedStyle(element).height);
    const width = Number.isFinite(styledWidth) ? styledWidth : 136;
    const height = Number.isFinite(styledHeight) ? styledHeight : cssPixels(element, "min-height");
    if (getComputedStyle(element).position === "absolute") {
      return rectangle(
        panelLeft + cssPixels(element, "left"),
        shellTop + cssPixels(element, "top"),
        width,
        height,
      );
    }
    return rectangle(
      panelLeft + cssPixels(ui.element, "padding-left") + (index % 2) * (width + 8),
      shellTop + 16 + Math.floor(index / 2) * (height + 8),
      width,
      height,
    );
  };
  return { shell, playfield, ui, controls, rectangle: rectangleFor };
};

const verify = (fixture: Fixture): boolean =>
  measureAppShellLayout(fixture.shell, fixture.playfield, fixture.ui.element, fixture.controls, {
    rectangle: fixture.rectangle,
    viewport: rectangle(0, 0, 1280, 720),
  });

afterEach(() => document.body.replaceChildren());

describe("app shell layout contract", () => {
  it("measures actual connected production DOM and all visible semantic controls", () => {
    const fixture = createFixture();

    expect(fixture.playfield.isConnected).toBe(true);
    expect(fixture.playfield.querySelector("canvas")?.isConnected).toBe(true);
    expect(fixture.controls).toHaveLength(13);
    expect(verify(fixture)).toBe(true);
  });

  it.each([
    ["body margin", () => (document.body.style.margin = "8px")],
    ["shell display", (fixture: Fixture) => (fixture.shell.style.display = "block")],
    [
      "shell columns",
      (fixture: Fixture) => (fixture.shell.style.gridTemplateColumns = "900px 304px"),
    ],
    ["shell gap", (fixture: Fixture) => (fixture.shell.style.gap = `${SHELL_GAP - 1}px`)],
    [
      "panel width",
      (fixture: Fixture) => (fixture.ui.element.style.minWidth = `${CONTROL_PANEL_WIDTH - 1}px`),
    ],
    ["hidden control", (fixture: Fixture) => (fixture.controls[0]!.style.display = "none")],
    [
      "zero-area control",
      (fixture: Fixture) => {
        fixture.controls[0]!.style.width = "0px";
        fixture.controls[0]!.style.height = "0px";
      },
    ],
    [
      "overlapping controls",
      (fixture: Fixture) => {
        const first = fixture.controls[0]!;
        const second = fixture.controls[1]!;
        second.style.position = "absolute";
        second.style.left = `${cssPixels(fixture.ui.element, "padding-left")}px`;
        second.style.top = "16px";
        first.style.position = "absolute";
        first.style.left = `${cssPixels(fixture.ui.element, "padding-left")}px`;
        first.style.top = "16px";
      },
    ],
  ])("rejects %s mutations through the loaded DOM/CSS path", (_name, mutate) => {
    const fixture = createFixture();
    mutate(fixture);
    expect(verify(fixture)).toBe(false);
  });
});
