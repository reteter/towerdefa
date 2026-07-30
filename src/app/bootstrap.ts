import { gameContent } from "../content/gameContent.ts";
import { KeyboardInput } from "../input/KeyboardInput.ts";
import { PointerInput } from "../input/PointerInput.ts";
import {
  CanvasRenderer,
  type CanvasContext2D,
  type CanvasSurface,
} from "../rendering/CanvasRenderer.ts";
import { createAttackEffects, type AttackEffect } from "../rendering/effects.ts";
import { createGame, createGameView, stepGame } from "../simulation/public.ts";
import { applyAppShellLayout } from "../ui/Layout.ts";
import { DomUi } from "../ui/DomUi.ts";
import { createUiViewModel } from "../ui/UiViewModel.ts";
import { GameController } from "./GameController.ts";
import type { FrameScheduler, TimeSource } from "./FixedStepClock.ts";

export interface BrowserGame {
  destroy(): void;
}

const getAppRoot = (document: Document): HTMLElement => {
  const root = document.querySelector<HTMLElement>("#app");

  if (root === null) {
    throw new Error("Application root element was not found.");
  }

  return root;
};

const createTimeSource = (window: Window): TimeSource => ({
  now: () => window.performance.now(),
});

const createFrameScheduler = (window: Window): FrameScheduler => ({
  requestFrame: (callback) => window.requestAnimationFrame(callback),
  cancelFrame: (id) => window.cancelAnimationFrame(id),
});

const createCanvasSurface = (canvas: HTMLCanvasElement): CanvasSurface => ({
  get width(): number {
    return canvas.width;
  },
  set width(value: number) {
    canvas.width = value;
  },
  get height(): number {
    return canvas.height;
  },
  set height(value: number) {
    canvas.height = value;
  },
  getContext: (type) => canvas.getContext(type) as unknown as CanvasContext2D | null,
});

/** Composes browser-only adapters around the public application and simulation APIs. */
export const bootstrap = (window: Window, document: Document): BrowserGame => {
  const root = getAppRoot(document);
  const shell = document.createElement("div");
  const playfield = document.createElement("section");
  const uiMount = document.createElement("div");
  const canvas = document.createElement("canvas");
  const controller = new GameController({
    content: gameContent,
    simulation: { createGame, createGameView, stepGame },
    timeSource: createTimeSource(window),
    scheduler: createFrameScheduler(window),
  });

  shell.className = "td-app-shell";
  applyAppShellLayout(shell);
  playfield.className = "td-playfield";
  playfield.setAttribute("aria-label", "Tower Defence playfield");
  canvas.setAttribute("aria-label", "Tower Defence map");
  playfield.append(canvas);
  root.replaceChildren(shell);
  uiMount.style.display = "contents";
  shell.append(playfield, uiMount);

  const renderer = new CanvasRenderer(createCanvasSurface(canvas));
  let effects: readonly AttackEffect[] = [];

  const render = (): void => {
    const snapshot = controller.getSnapshot();
    const bounds = canvas.getBoundingClientRect();
    renderer.resize(
      {
        cssWidth: bounds.width,
        cssHeight: bounds.height,
        devicePixelRatio: window.devicePixelRatio,
      },
      snapshot.game,
    );
    renderer.render(
      {
        game: snapshot.game,
        selectedBuildPadId: snapshot.selectedBuildPadId,
        effects,
      },
      window.performance.now(),
    );
  };

  const pointerInput = new PointerInput({
    element: canvas,
    getViewport: () => {
      const viewport = renderer.getViewport();
      if (viewport === null) {
        throw new Error("Pointer input requires an initialized renderer viewport.");
      }
      return viewport;
    },
    getBuildPads: () => controller.getSnapshot().game.buildPads,
    dispatch: (intent) => controller.dispatch(intent),
  });
  const keyboardInput = new KeyboardInput({
    element: document,
    getBuildPads: () => controller.getSnapshot().game.buildPads,
    getSelectedBuildPadId: () => controller.getSnapshot().selectedBuildPadId,
    dispatch: (intent) => controller.dispatch(intent),
  });
  const ui = new DomUi({
    mount: uiMount,
    app: controller,
    toViewModel: (snapshot) => createUiViewModel({ ...snapshot, content: gameContent }),
    modalBackground: [playfield],
  });
  const unsubscribe = controller.subscribe((snapshot) => {
    effects = Object.freeze([
      ...effects.filter((effect) => effect.expiresAtMilliseconds > window.performance.now()),
      ...createAttackEffects(
        snapshot.recentEvents,
        snapshot.previousGame,
        snapshot.game,
        window.performance.now(),
      ),
    ]);
    render();
  });
  const onResize = (): void => render();
  const onVisibilityChange = (): void => {
    controller.handleVisibilityChange(document.hidden);
  };

  pointerInput.connect();
  keyboardInput.connect();
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibilityChange);
  render();
  controller.start();

  return Object.freeze({
    destroy: () => {
      unsubscribe();
      pointerInput.disconnect();
      keyboardInput.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      ui.dispose();
      controller.destroy();
      root.replaceChildren();
    },
  });
};
