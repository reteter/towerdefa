// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";

import {
  createApplicationActionCapabilities,
  type AppIntent,
  type ApplicationSnapshot,
  type GameApp,
} from "../../src/app/ports.ts";
import { gameContent } from "../../src/content/gameContent.ts";
import {
  createGame,
  createGameView,
  type GameEvent,
  type GameState,
  type GameView,
} from "../../src/simulation/public.ts";
import { DomUi } from "../../src/ui/DomUi.ts";
import { createUiViewModel } from "../../src/ui/UiViewModel.ts";

const snapshot = (
  overrides: Partial<GameState> = {},
  selectedBuildPadId = "B1",
  pauseStatus: "active" | "paused" = "active",
): ApplicationSnapshot => {
  const initial = createGame(gameContent);
  const state: GameState = {
    ...initial,
    ...overrides,
    wave: { ...initial.wave, ...overrides.wave },
  };
  const futureSnapshotFields: {
    readonly recentEvents: readonly GameEvent[];
    readonly previousGame: GameView | null;
  } = {
    recentEvents: [],
    previousGame: null,
  };
  const result = {
    game: createGameView(state, gameContent),
    ...futureSnapshotFields,
    pauseStatus,
    selectedBuildPadId,
    actionCapabilities: createApplicationActionCapabilities(state.status, pauseStatus),
  };
  const compatible: ApplicationSnapshot = result;
  return compatible;
};

class FakeApp implements GameApp {
  readonly intents: AppIntent[] = [];
  private listeners = new Set<(next: ApplicationSnapshot) => void>();
  constructor(private current: ApplicationSnapshot) {}
  getSnapshot(): ApplicationSnapshot {
    return this.current;
  }
  dispatch(intent: AppIntent): void {
    this.intents.push(intent);
  }
  subscribe(listener: (next: ApplicationSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  update(next: ApplicationSnapshot): void {
    this.current = next;
    this.listeners.forEach((listener) => listener(next));
  }
}

const model = (next: ApplicationSnapshot) => createUiViewModel({ ...next, content: gameContent });

describe("DOM UI", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders HUD values, all Build Pad controls, and dispatches the keyboard core loop", () => {
    const app = new FakeApp(snapshot());
    const ui = new DomUi({ mount: document.body, app, toViewModel: model });

    expect(document.body.textContent).toContain("240");
    expect(document.body.textContent).toContain("20");
    expect(document.body.textContent).toContain("Wave 1 / 5");
    expect(document.body.textContent).toContain("10 queued + 0 active");
    expect(document.body.textContent).toContain("Preparation");
    const pads = [...document.querySelectorAll<HTMLButtonElement>("button[data-pad-id]")];
    expect(pads).toHaveLength(8);
    expect(
      pads.every((button) => button.getAttribute("aria-label")?.startsWith("Build Pad ")),
    ).toBe(true);
    pads[0]?.focus();
    expect(document.activeElement).toBe(pads[0]);
    pads[1]?.click();
    app.update(snapshot({}, "B2"));
    document.querySelector<HTMLButtonElement>("button[data-action='build-bolt']")?.click();
    document.querySelector<HTMLButtonElement>("button[data-action='wave']")?.click();
    document.querySelector<HTMLButtonElement>("button[data-action='restart']")?.click();
    expect(app.intents).toEqual([
      { type: "selectBuildPad", padId: "B2" },
      { type: "buildTower", padId: "B2", towerTypeId: "bolt" },
      { type: "startWave" },
      { type: "restartGame" },
    ]);
    ui.dispose();
  });

  it("dispatches Upgrade Tower and Pause from the stable semantic controls", () => {
    const app = new FakeApp(
      snapshot({
        status: "defense",
        towers: {
          1: { id: 1, padId: "B1", towerTypeId: "bolt", level: 1, nextAttackTick: 0 },
        },
      }),
    );
    new DomUi({ mount: document.body, app, toViewModel: model });

    document.querySelector<HTMLButtonElement>("button[data-action='upgrade']")?.click();
    document.querySelector<HTMLButtonElement>("button[data-action='pause']")?.click();
    expect(app.intents).toEqual([{ type: "upgradeTower", towerId: 1 }, { type: "pause" }]);
  });

  it("dispatches Start Next Wave by semantic action ID", () => {
    const app = new FakeApp(snapshot({ status: "intermission" }));
    new DomUi({ mount: document.body, app, toViewModel: model });

    document.querySelector<HTMLButtonElement>("button[data-action='wave']")?.click();

    expect(app.intents).toEqual([{ type: "startNextWave" }]);
  });

  it("keeps disabled actions visible with their canonical reason and exposes overlays", () => {
    const app = new FakeApp(snapshot({ status: "defense" }, "B1", "paused"));
    new DomUi({ mount: document.body, app, toViewModel: model });

    const build = document.querySelector<HTMLButtonElement>("button[data-action='build-bolt']");
    expect(build?.disabled).toBe(true);
    expect(document.body.textContent).toContain("Unavailable during Pause");
    expect(document.querySelector(".td-overlay")?.textContent).toContain("Pause");
    expect(document.activeElement).toBe(
      document.querySelector<HTMLButtonElement>(".td-overlay [data-action='primary']"),
    );
    expect(document.querySelector(".td-hud")?.hasAttribute("inert")).toBe(true);
    document.querySelector<HTMLButtonElement>(".td-overlay [data-action='primary']")?.click();
    document.querySelector<HTMLButtonElement>(".td-overlay [data-action='restart']")?.click();
    expect(app.intents).toEqual([{ type: "resume" }, { type: "restartGame" }]);
  });

  it("updates terminal overlays and removes its subscription when disposed", () => {
    const app = new FakeApp(snapshot());
    const ui = new DomUi({ mount: document.body, app, toViewModel: model });
    const previousFocus = document.querySelector<HTMLButtonElement>("button[data-action='wave']");
    previousFocus?.focus();
    app.update(snapshot({ status: "victory" }));
    expect(document.querySelector(".td-overlay")?.textContent).toContain("Victory");
    expect(document.querySelector("[role='dialog']")?.getAttribute("aria-modal")).toBe("true");
    expect(document.activeElement).toBe(
      document.querySelector<HTMLButtonElement>(".td-overlay [data-action='restart']"),
    );
    expect(
      document.querySelector<HTMLButtonElement>(".td-overlay [data-action='restart']")?.disabled,
    ).toBe(false);
    app.update(snapshot());
    expect(document.activeElement).toBe(previousFocus);
    expect(document.querySelector(".td-hud")?.hasAttribute("inert")).toBe(false);
    ui.dispose();
    app.update(snapshot({ status: "defeat" }));
    expect(document.body.children).toHaveLength(0);
  });

  it("makes external playfield elements inert while a modal is active and restores focus and attributes", () => {
    const playfield = document.createElement("section");
    const canvas = document.createElement("canvas");
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-hidden", "false");
    playfield.append(canvas);
    const mount = document.createElement("div");
    document.body.append(playfield, mount);
    const app = new FakeApp(snapshot());
    const ui = new DomUi({ mount, app, toViewModel: model, modalBackground: [playfield, canvas] });
    canvas.focus();
    app.update(snapshot({ status: "defense" }, "B1", "paused"));
    expect(document.activeElement).toBe(
      document.querySelector<HTMLButtonElement>(".td-overlay [data-action='primary']"),
    );
    for (const background of [
      playfield,
      canvas,
      document.querySelector(".td-hud"),
      document.querySelector(".td-build-panel"),
    ]) {
      expect(background?.getAttribute("inert")).toBe("");
      expect(background?.getAttribute("aria-hidden")).toBe("true");
    }
    app.update(snapshot());
    expect(document.activeElement).toBe(canvas);
    expect(playfield.hasAttribute("inert")).toBe(false);
    expect(canvas.getAttribute("aria-hidden")).toBe("false");
    canvas.focus();
    app.update(snapshot({ status: "defense" }, "B1", "paused"));
    ui.dispose();
    expect(document.activeElement).toBe(canvas);
    expect(canvas.getAttribute("aria-hidden")).toBe("false");
  });
});
