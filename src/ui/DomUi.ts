import type { ApplicationSnapshot, GameApp, Unsubscribe } from "../app/ports.ts";
import { BuildPanel } from "./BuildPanel.ts";
import { Hud } from "./Hud.ts";
import { Overlay } from "./Overlay.ts";
import type { UiActionId, UiViewModel } from "./UiViewModel.ts";

export interface DomUiOptions {
  readonly mount: HTMLElement;
  readonly app: GameApp;
  readonly toViewModel: (snapshot: ApplicationSnapshot) => UiViewModel;
  /** Presentation elements outside the DOM UI that must be unavailable behind a modal overlay. */
  readonly modalBackground?: readonly HTMLElement[];
}

export class DomUi {
  readonly element: HTMLElement;
  private readonly app: GameApp;
  private readonly toViewModel: DomUiOptions["toViewModel"];
  private readonly unsubscribe: Unsubscribe;
  private disposed = false;
  private readonly hud: Hud;
  private readonly buildPanel: BuildPanel;
  private readonly overlay: Overlay;

  constructor(options: DomUiOptions) {
    if (!(options.mount instanceof HTMLElement)) {
      throw new Error("DOM UI requires an HTMLElement mount point.");
    }
    this.app = options.app;
    this.toViewModel = options.toViewModel;
    this.element = document.createElement("aside");
    this.element.className = "td-ui";
    this.element.setAttribute("aria-label", "Tower Defence controls");
    this.hud = new Hud({
      onWave: () => this.dispatchAction(this.currentModel().waveAction?.id),
      onPause: () => this.dispatchAction(this.currentModel().pauseAction.id),
      onRestart: () => this.dispatchAction(this.currentModel().restartAction.id),
    });
    this.buildPanel = new BuildPanel({
      onSelectPad: (padId) => this.app.dispatch({ type: "selectBuildPad", padId }),
      onBuild: (padId, towerTypeId) =>
        this.app.dispatch({ type: "buildTower", padId, towerTypeId }),
      onUpgrade: (towerId) => this.app.dispatch({ type: "upgradeTower", towerId }),
    });
    this.overlay = new Overlay({
      onAction: (action) => this.dispatchAction(action),
      background: [this.hud.element, this.buildPanel.element, ...(options.modalBackground ?? [])],
    });
    this.element.append(this.hud.element, this.buildPanel.element, this.overlay.element);
    options.mount.replaceChildren(this.element);
    this.render(this.app.getSnapshot());
    this.unsubscribe = this.app.subscribe((snapshot) => this.render(snapshot));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe();
    this.overlay.dispose();
    this.element.remove();
  }

  private render(snapshot: ApplicationSnapshot): void {
    if (this.disposed) return;
    const model = this.toViewModel(snapshot);
    this.hud.render(model);
    this.buildPanel.render(model);
    this.overlay.render(model);
  }

  private currentModel(): UiViewModel {
    return this.toViewModel(this.app.getSnapshot());
  }

  private dispatchAction(action: UiActionId | undefined): void {
    switch (action) {
      case "startWave":
      case "startNextWave":
      case "pause":
      case "resume":
      case "restartGame":
        this.app.dispatch({ type: action });
        return;
      case "buildTower":
      case "upgradeTower":
      case undefined:
        return;
    }
  }
}
