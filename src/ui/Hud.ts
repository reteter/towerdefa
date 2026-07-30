import type { UiActionViewModel, UiViewModel } from "./UiViewModel.ts";

export interface HudActions {
  readonly onWave: () => void;
  readonly onPause: () => void;
  readonly onRestart: () => void;
}

const setAction = (
  button: HTMLButtonElement,
  reason: HTMLElement,
  action: UiActionViewModel | null,
): void => {
  if (action === null) {
    button.hidden = true;
    reason.hidden = true;
    return;
  }

  button.hidden = false;
  button.textContent = action.label;
  button.disabled = !action.enabled;
  reason.textContent = action.disabledReason ?? "";
  reason.hidden = action.disabledReason === null;
  button.setAttribute("aria-describedby", reason.id);
};

export class Hud {
  readonly element: HTMLElement;
  private readonly currency: HTMLElement;
  private readonly baseHealth: HTMLElement;
  private readonly wave: HTMLElement;
  private readonly enemies: HTMLElement;
  private readonly status: HTMLElement;
  private readonly waveButton: HTMLButtonElement;
  private readonly waveReason: HTMLElement;
  private readonly pauseButton: HTMLButtonElement;
  private readonly pauseReason: HTMLElement;
  private readonly restartButton: HTMLButtonElement;
  private readonly restartReason: HTMLElement;

  constructor(actions: HudActions) {
    this.element = document.createElement("section");
    this.element.className = "td-hud";
    this.element.setAttribute("aria-label", "Game HUD");
    this.element.innerHTML = `
      <dl class="td-hud__values">
        <div><dt>Currency</dt><dd data-field="currency"></dd></div>
        <div><dt>Base Health</dt><dd data-field="base-health"></dd></div>
        <div><dt>Wave</dt><dd data-field="wave"></dd></div>
        <div><dt>Enemies</dt><dd data-field="enemies"></dd></div>
        <div><dt>Game Status</dt><dd data-field="status" aria-live="polite"></dd></div>
      </dl>
      <div class="td-actions">
        <div><button type="button" data-action="wave"></button><p class="td-reason" id="td-wave-reason"></p></div>
        <div><button type="button" data-action="pause"></button><p class="td-reason" id="td-pause-reason"></p></div>
        <div><button type="button" data-action="restart">Restart Game</button><p class="td-reason" id="td-restart-reason"></p></div>
      </div>`;
    this.currency = this.required("[data-field='currency']");
    this.baseHealth = this.required("[data-field='base-health']");
    this.wave = this.required("[data-field='wave']");
    this.enemies = this.required("[data-field='enemies']");
    this.status = this.required("[data-field='status']");
    this.waveButton = this.required("[data-action='wave']");
    this.waveReason = this.required("#td-wave-reason");
    this.pauseButton = this.required("[data-action='pause']");
    this.pauseReason = this.required("#td-pause-reason");
    this.restartButton = this.required("[data-action='restart']");
    this.restartReason = this.required("#td-restart-reason");
    this.waveButton.addEventListener("click", actions.onWave);
    this.pauseButton.addEventListener("click", actions.onPause);
    this.restartButton.addEventListener("click", actions.onRestart);
  }

  render(model: UiViewModel): void {
    this.currency.textContent = String(model.hud.currency);
    this.baseHealth.textContent = String(model.hud.baseHealth);
    this.wave.textContent = model.hud.wave;
    this.enemies.textContent = `${model.hud.pendingEnemyCount} queued + ${model.hud.activeEnemyCount} active`;
    this.status.textContent = model.hud.gameStatus;
    setAction(this.waveButton, this.waveReason, model.waveAction);
    setAction(this.pauseButton, this.pauseReason, model.pauseAction);
    setAction(this.restartButton, this.restartReason, model.restartAction);
  }

  private required<T extends Element>(selector: string): T {
    const element = this.element.querySelector<T>(selector);
    if (element === null) {
      throw new Error(`HUD is missing required element "${selector}".`);
    }
    return element;
  }
}
