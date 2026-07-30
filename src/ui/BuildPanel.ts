import type { BuildPadId, TowerTypeId } from "../simulation/public.ts";
import type { SelectedBuildPadViewModel, UiActionViewModel, UiViewModel } from "./UiViewModel.ts";

export interface BuildPanelActions {
  readonly onSelectPad: (padId: BuildPadId) => void;
  readonly onBuild: (padId: BuildPadId, towerTypeId: TowerTypeId) => void;
  readonly onUpgrade: (towerId: number) => void;
}

const actionMarkup = (action: UiActionViewModel, key: string): string => {
  const reason = action.disabledReason;
  return `<div class="td-action"><button type="button" data-action="${key}" data-action-id="${action.id}" ${action.enabled ? "" : "disabled"} aria-describedby="${key}-reason">${action.label}</button><p class="td-reason" id="${key}-reason" ${reason === null ? "hidden" : ""}>${reason ?? ""}</p></div>`;
};

export class BuildPanel {
  readonly element: HTMLElement;
  private readonly padList: HTMLElement;
  private readonly details: HTMLElement;
  private readonly actions: BuildPanelActions;

  constructor(actions: BuildPanelActions) {
    this.actions = actions;
    this.element = document.createElement("section");
    this.element.className = "td-build-panel";
    this.element.setAttribute("aria-label", "Build controls");
    this.element.innerHTML = `<h2>Build Pads</h2><div class="td-build-pads" role="group" aria-label="Build Pads"></div><p class="td-reason" id="td-pad-reason" hidden></p><section class="td-build-details" aria-live="polite"><h2>Selected Build Pad</h2><p>Select a Build Pad to inspect it.</p></section>`;
    this.padList = this.required(".td-build-pads");
    this.details = this.required(".td-build-details");
    this.padList.addEventListener("click", this.handlePadClick);
    this.details.addEventListener("click", this.handleDetailClick);
  }

  render(model: UiViewModel): void {
    this.renderPads(model);
    this.renderDetails(model.selectedBuildPad);
  }

  private renderPads(model: UiViewModel): void {
    const known = new Map(
      [...this.padList.querySelectorAll<HTMLButtonElement>("button[data-pad-id]")].map((button) => [
        button.dataset["padId"],
        button,
      ]),
    );
    const padReason = this.required<HTMLElement>("#td-pad-reason");
    const disabledReason = model.buildPads.find((pad) => !pad.enabled)?.disabledReason ?? null;
    padReason.textContent = disabledReason ?? "";
    padReason.hidden = disabledReason === null;
    for (const pad of model.buildPads) {
      let button = known.get(pad.id);
      if (button === undefined) {
        button = document.createElement("button");
        button.type = "button";
        button.dataset["padId"] = pad.id;
        this.padList.append(button);
      }
      button.textContent = pad.occupied ? `${pad.label} (occupied)` : pad.label;
      button.disabled = !pad.enabled;
      button.setAttribute("aria-pressed", String(pad.selected));
      button.setAttribute("aria-label", pad.label);
      button.setAttribute("aria-describedby", "td-pad-reason");
    }
  }

  private renderDetails(selected: SelectedBuildPadViewModel | null): void {
    const focusKey =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset["uiFocus"]
        : undefined;
    if (selected === null) {
      delete this.details.dataset["towerId"];
      this.details.innerHTML = `<h2>Selected Build Pad</h2><p>Select a Build Pad to inspect it.</p>`;
      return;
    }
    if (selected.kind === "empty") {
      delete this.details.dataset["towerId"];
      this.details.innerHTML = `<h2>${selected.label}</h2><p>Empty Build Pad</p>${selected.buildOptions.map((option) => `<article><h3>${option.name}</h3><p>${option.roleLabel}</p><p>Build Cost: ${option.buildCost} Currency</p>${actionMarkup(option.action, `build-${option.towerTypeId}`)}</article>`).join("")}`;
    } else {
      const tower = selected.tower;
      this.details.dataset["towerId"] = String(tower.id);
      const splash =
        tower.splashRadiusPixels === null
          ? ""
          : `<dt>Splash Radius</dt><dd>${tower.splashRadiusPixels} px</dd>`;
      const upgrade = selected.upgrade.maximumLevel
        ? `<p>Max level</p>`
        : `<p>Upgrade Cost: ${selected.upgrade.upgradeCost} Currency</p>${actionMarkup(selected.upgrade.action, "upgrade")}`;
      this.details.innerHTML = `<h2>${selected.label}</h2><h3>${tower.name} — Level ${tower.level}</h3><p>${tower.roleLabel}</p><dl><dt>Damage</dt><dd>${tower.damage} ${tower.damageTypeLabel}</dd><dt>Attack Interval</dt><dd>${tower.attackIntervalSeconds} seconds</dd><dt>Range</dt><dd>${tower.rangePixels} px</dd>${splash}<dt>Cooldown</dt><dd>${tower.cooldownTicksRemaining} ticks</dd></dl>${upgrade}`;
    }
    for (const button of this.details.querySelectorAll<HTMLButtonElement>("button[data-action]")) {
      button.dataset["uiFocus"] = button.dataset["action"];
    }
    if (focusKey !== undefined) {
      this.details.querySelector<HTMLElement>(`[data-ui-focus="${focusKey}"]`)?.focus();
    }
  }

  private handlePadClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button[data-pad-id]");
    if (button?.dataset["padId"] !== undefined) {
      this.actions.onSelectPad(button.dataset["padId"]);
    }
  };

  private handleDetailClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLButtonElement>("button[data-action]");
    if (button === null || button.disabled) return;
    const actionId = button.dataset["actionId"];
    const padId =
      this.padList.querySelector<HTMLButtonElement>("[aria-pressed='true']")?.dataset["padId"];
    if (actionId === "buildTower" && padId !== undefined) {
      const towerTypeId = button.dataset["action"]?.replace("build-", "");
      if (towerTypeId !== undefined) this.actions.onBuild(padId, towerTypeId);
    } else if (actionId === "upgradeTower") {
      const id = Number(this.details.dataset["towerId"]);
      if (Number.isInteger(id)) this.actions.onUpgrade(id);
    }
  };

  private required<T extends Element>(selector: string): T {
    const element = this.element.querySelector<T>(selector);
    if (element === null) throw new Error(`Build panel is missing required element "${selector}".`);
    return element;
  }
}
