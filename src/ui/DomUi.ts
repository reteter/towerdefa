import type { AppIntent, ApplicationSnapshot, GameApp, Unsubscribe } from "../app/ports.ts";
import { BuildPanel } from "./BuildPanel.ts";
import { Hud } from "./Hud.ts";
import { Overlay } from "./Overlay.ts";
import type { UiViewModel } from "./UiViewModel.ts";

export interface DomUiOptions {
  readonly mount: HTMLElement;
  readonly app: GameApp;
  readonly toViewModel: (snapshot: ApplicationSnapshot) => UiViewModel;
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
      onWave: () => this.dispatchWave(),
      onPause: () => this.dispatchPause(),
      onRestart: () => this.app.dispatch({ type: "restartGame" }),
    });
    this.buildPanel = new BuildPanel({
      onSelectPad: (padId) => this.app.dispatch({ type: "selectBuildPad", padId }),
      onBuild: (padId, towerTypeId) =>
        this.app.dispatch({ type: "buildTower", padId, towerTypeId }),
      onUpgrade: (towerId) => this.app.dispatch({ type: "upgradeTower", towerId }),
    });
    this.overlay = new Overlay({
      onResume: () => this.app.dispatch({ type: "resume" }),
      onRestart: () => this.app.dispatch({ type: "restartGame" }),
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
    this.element.remove();
  }

  private render(snapshot: ApplicationSnapshot): void {
    if (this.disposed) return;
    const model = this.toViewModel(snapshot);
    this.hud.render(model);
    this.buildPanel.render(model);
    this.overlay.render(model);
  }

  private dispatchWave(): void {
    const action = this.toViewModel(this.app.getSnapshot()).waveAction;
    if (action?.label === "Start Wave") this.app.dispatch({ type: "startWave" });
    if (action?.label === "Start Next Wave") this.app.dispatch({ type: "startNextWave" });
  }

  private dispatchPause(): void {
    const action = this.toViewModel(this.app.getSnapshot()).pauseAction;
    this.app.dispatch({ type: action.label === "Resume" ? "resume" : "pause" } satisfies AppIntent);
  }
}
