import type { UiActionId, UiViewModel } from "./UiViewModel.ts";

export interface OverlayActions {
  readonly onAction: (action: UiActionId) => void;
  readonly background: readonly HTMLElement[];
}

export class Overlay {
  readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly primary: HTMLButtonElement;
  private readonly restart: HTMLButtonElement;
  private readonly background: readonly HTMLElement[];
  private readonly onAction: OverlayActions["onAction"];
  private readonly backgroundAttributes = new Map<
    HTMLElement,
    { inert: string | null; ariaHidden: string | null }
  >();
  private previousFocus: HTMLElement | null = null;
  private active = false;

  constructor(actions: OverlayActions) {
    this.background = actions.background;
    this.onAction = actions.onAction;
    this.element = document.createElement("section");
    this.element.className = "td-overlay";
    this.element.hidden = true;
    this.element.innerHTML = `<div class="td-overlay__dialog" role="dialog" aria-modal="true" aria-labelledby="td-overlay-title"><h2 id="td-overlay-title"></h2><button type="button" data-action="primary"></button><button type="button" data-action="restart"></button></div>`;
    this.title = this.required("h2");
    this.primary = this.required("[data-action='primary']");
    this.restart = this.required("[data-action='restart']");
    this.primary.addEventListener("click", () => this.dispatch(this.primary));
    this.restart.addEventListener("click", () => this.dispatch(this.restart));
  }

  render(model: UiViewModel): void {
    const overlay = model.overlay;
    if (overlay === null) {
      this.close();
      return;
    }
    if (!this.active) this.open();
    this.element.hidden = false;
    this.title.textContent = overlay.title;
    this.setAction(this.primary, overlay.primaryAction);
    this.setAction(this.restart, overlay.restartAction);
    const target = overlay.primaryAction?.enabled ? this.primary : this.restart;
    target.focus();
  }

  dispose(): void {
    this.close();
  }

  private open(): void {
    this.active = true;
    this.previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    for (const element of this.background) {
      this.backgroundAttributes.set(element, {
        inert: element.getAttribute("inert"),
        ariaHidden: element.getAttribute("aria-hidden"),
      });
      element.setAttribute("inert", "");
      element.setAttribute("aria-hidden", "true");
    }
  }

  private close(): void {
    if (!this.active) return;
    this.active = false;
    this.element.hidden = true;
    for (const element of this.background) {
      const attributes = this.backgroundAttributes.get(element);
      if (attributes?.inert === null) element.removeAttribute("inert");
      else if (attributes !== undefined) element.setAttribute("inert", attributes.inert);
      if (attributes?.ariaHidden === null) element.removeAttribute("aria-hidden");
      else if (attributes !== undefined) element.setAttribute("aria-hidden", attributes.ariaHidden);
    }
    this.backgroundAttributes.clear();
    if (this.previousFocus?.isConnected && !this.previousFocus.matches(":disabled")) {
      this.previousFocus.focus();
    }
    this.previousFocus = null;
  }

  private setAction(button: HTMLButtonElement, action: UiViewModel["pauseAction"] | null): void {
    button.hidden = action === null;
    if (action === null) return;
    button.dataset["actionId"] = action.id;
    button.textContent = action.label;
    button.disabled = !action.enabled;
  }

  private dispatch(button: HTMLButtonElement): void {
    const actionId = button.dataset["actionId"] as UiActionId | undefined;
    if (!button.disabled && actionId !== undefined) this.onAction(actionId);
  }

  private required<T extends Element>(selector: string): T {
    const element = this.element.querySelector<T>(selector);
    if (element === null) throw new Error(`Overlay is missing required element "${selector}".`);
    return element;
  }
}
