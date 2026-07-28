import type { UiViewModel } from "./UiViewModel.ts";

export interface OverlayActions {
  readonly onResume: () => void;
  readonly onRestart: () => void;
}

export class Overlay {
  readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly resume: HTMLButtonElement;
  private readonly restart: HTMLButtonElement;

  constructor(actions: OverlayActions) {
    this.element = document.createElement("section");
    this.element.className = "td-overlay";
    this.element.hidden = true;
    this.element.setAttribute("role", "status");
    this.element.setAttribute("aria-live", "assertive");
    this.element.innerHTML = `<div class="td-overlay__dialog"><h2></h2><button type="button" data-action="resume">Resume</button><button type="button" data-action="restart">Restart Game</button></div>`;
    this.title = this.required("h2");
    this.resume = this.required("[data-action='resume']");
    this.restart = this.required("[data-action='restart']");
    this.resume.addEventListener("click", actions.onResume);
    this.restart.addEventListener("click", actions.onRestart);
  }

  render(model: UiViewModel): void {
    const overlay = model.overlay;
    this.element.hidden = overlay === null;
    if (overlay === null) return;
    this.title.textContent = overlay.title;
    this.resume.hidden = overlay.title !== "Pause";
    this.resume.disabled = !model.pauseAction.enabled;
    this.restart.disabled = !model.restartAction.enabled;
  }

  private required<T extends Element>(selector: string): T {
    const element = this.element.querySelector<T>(selector);
    if (element === null) throw new Error(`Overlay is missing required element "${selector}".`);
    return element;
  }
}
