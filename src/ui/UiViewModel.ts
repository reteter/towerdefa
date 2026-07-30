import type { GameContent } from "../content/schema.ts";
import type {
  BuildPadId,
  BuildPadView,
  CommandCapability,
  Currency,
  Damage,
  DamageType,
  GameStatus,
  GameView,
  LogicalPixel,
  Tick,
  TowerId,
  TowerLevel,
  TowerTypeId,
  TowerView,
} from "../simulation/public.ts";

export type UiActionId =
  | "buildTower"
  | "upgradeTower"
  | "startWave"
  | "startNextWave"
  | "pause"
  | "resume"
  | "restartGame";

export interface UiActionViewModel {
  readonly id: UiActionId;
  readonly label: string;
  readonly enabled: boolean;
  readonly disabledReason: string | null;
}

export interface HudViewModel {
  readonly currency: Currency;
  readonly baseHealth: number;
  readonly wave: string;
  readonly pendingEnemyCount: number;
  readonly activeEnemyCount: number;
  readonly enemyCount: number;
  readonly gameStatus: string;
}

export interface BuildPadControlViewModel {
  readonly id: BuildPadId;
  readonly label: string;
  readonly selected: boolean;
  readonly occupied: boolean;
  readonly enabled: boolean;
  readonly disabledReason: string | null;
}

export interface BuildOptionViewModel {
  readonly towerTypeId: TowerTypeId;
  readonly name: string;
  readonly roleLabel: string;
  readonly buildCost: Currency;
  readonly affordable: boolean;
  readonly action: UiActionViewModel;
}

export interface EmptyBuildPadViewModel {
  readonly kind: "empty";
  readonly id: BuildPadId;
  readonly label: string;
  readonly buildOptions: readonly BuildOptionViewModel[];
}

export interface TowerStatsViewModel {
  readonly id: TowerId;
  readonly towerTypeId: TowerTypeId;
  readonly name: string;
  readonly roleLabel: string;
  readonly level: TowerLevel;
  readonly damageType: DamageType;
  readonly damageTypeLabel: "Light Damage" | "Heavy Damage";
  readonly damage: Damage;
  readonly attackIntervalTicks: Tick;
  readonly attackIntervalSeconds: number;
  readonly rangePixels: LogicalPixel;
  readonly splashRadiusPixels: LogicalPixel | null;
  readonly cooldownTicksRemaining: Tick;
}

export interface UpgradeViewModel {
  readonly upgradeCost: Currency | null;
  readonly affordable: boolean | null;
  readonly maximumLevel: boolean;
  readonly action: UiActionViewModel;
}

export interface OccupiedBuildPadViewModel {
  readonly kind: "occupied";
  readonly id: BuildPadId;
  readonly label: string;
  readonly tower: TowerStatsViewModel;
  readonly upgrade: UpgradeViewModel;
}

export type SelectedBuildPadViewModel = EmptyBuildPadViewModel | OccupiedBuildPadViewModel;

export interface OverlayViewModel {
  readonly title: "Pause" | "Victory" | "Defeat";
  readonly primaryAction: UiActionViewModel | null;
  readonly restartAction: UiActionViewModel;
}

export interface UiViewModel {
  readonly hud: HudViewModel;
  readonly buildPads: readonly BuildPadControlViewModel[];
  readonly selectedBuildPad: SelectedBuildPadViewModel | null;
  readonly waveAction: UiActionViewModel | null;
  readonly pauseAction: UiActionViewModel;
  readonly restartAction: UiActionViewModel;
  readonly overlay: OverlayViewModel | null;
}

export interface CreateUiViewModelInput {
  readonly game: GameView;
  readonly content: GameContent;
  readonly selectedBuildPadId: BuildPadId | null;
  readonly pauseStatus: "active" | "paused";
  readonly actionCapabilities: {
    readonly ordinaryIntent: UiCapabilityInput;
    readonly selectBuildPad: UiCapabilityInput;
    readonly pause: UiCapabilityInput;
    readonly resume: UiCapabilityInput;
    readonly restartGame: UiCapabilityInput;
  };
}

export interface UiCapabilityInput {
  readonly enabled: boolean;
  readonly unavailableCause: unknown;
  readonly disabledReason: string | null;
}

const GAME_STATUS_LABELS: Readonly<Record<GameStatus, string>> = Object.freeze({
  preparation: "Preparation",
  defense: "Defense",
  intermission: "Intermission",
  victory: "Victory",
  defeat: "Defeat",
});

const action = (
  id: UiActionId,
  label: string,
  enabled: boolean,
  disabledReason: string | null,
): UiActionViewModel =>
  Object.freeze(
    Object.defineProperty(
      {
        label,
        enabled,
        disabledReason,
      },
      "id",
      { value: id },
    ),
  ) as UiActionViewModel;

const getCommandDisabledReason = (capability: CommandCapability): string | null => {
  if (capability.enabled) {
    return null;
  }

  switch (capability.rejectionReason.type) {
    case "gameStatusDoesNotAllowCommand":
      return `Unavailable after ${GAME_STATUS_LABELS[capability.rejectionReason.status]}`;
    case "insufficientCurrency":
      return `Not Affordable: requires ${capability.rejectionReason.requiredCurrency} Currency`;
    case "maximumTowerLevel":
      return "Max level";
    case "buildPadNotFound":
    case "buildPadOccupied":
    case "towerTypeNotFound":
    case "towerNotFound":
    case "wrongTick":
      return "Unavailable";
  }
};

const getCombinedDisabledReason = (
  simulationCapability: CommandCapability,
  applicationCapability: UiCapabilityInput,
): string | null =>
  applicationCapability.enabled
    ? getCommandDisabledReason(simulationCapability)
    : applicationCapability.disabledReason;

const createBuildOptions = (
  pad: BuildPadView,
  content: GameContent,
  applicationCapability: UiCapabilityInput,
): readonly BuildOptionViewModel[] => {
  return Object.freeze(
    pad.buildOptions.map((option): BuildOptionViewModel => {
      const tower = content.towers[option.towerTypeId];
      if (tower === undefined) {
        throw new Error(`Build option references missing Tower type "${option.towerTypeId}".`);
      }
      const disabledReason = getCombinedDisabledReason(option.capability, applicationCapability);

      return Object.freeze({
        towerTypeId: tower.id,
        name: tower.name,
        roleLabel: tower.roleLabel,
        buildCost: option.buildCost,
        affordable: option.affordable,
        action: action(
          "buildTower",
          `Build ${tower.name}`,
          disabledReason === null,
          disabledReason,
        ),
      });
    }),
  );
};

const createTowerStats = (
  tower: TowerView,
  content: GameContent,
  gameTick: Tick,
): TowerStatsViewModel => {
  const definition = content.towers[tower.towerTypeId];

  if (definition === undefined) {
    throw new Error(`Tower ${tower.id} references missing Tower type "${tower.towerTypeId}".`);
  }

  return Object.freeze({
    id: tower.id,
    towerTypeId: tower.towerTypeId,
    name: tower.name,
    roleLabel: definition.roleLabel,
    level: tower.level,
    damageType: tower.damageType,
    damageTypeLabel: tower.damageType === "light" ? "Light Damage" : "Heavy Damage",
    damage: tower.damage,
    attackIntervalTicks: tower.attackIntervalTicks,
    attackIntervalSeconds: tower.attackIntervalTicks / content.tickRate,
    rangePixels: tower.rangePixels,
    splashRadiusPixels: tower.splashRadiusPixels,
    cooldownTicksRemaining: Math.max(0, tower.nextAttackTick - gameTick),
  });
};

const createUpgrade = (
  tower: TowerView,
  applicationCapability: UiCapabilityInput,
): UpgradeViewModel => {
  if (tower.upgrade.maximumLevel) {
    return Object.freeze({
      upgradeCost: null,
      affordable: null,
      maximumLevel: true,
      action: action("upgradeTower", "Upgrade Tower", false, "Max level"),
    });
  }

  const disabledReason = getCombinedDisabledReason(tower.upgrade.capability, applicationCapability);

  return Object.freeze({
    upgradeCost: tower.upgrade.upgradeCost,
    affordable: tower.upgrade.affordable,
    maximumLevel: false,
    action: action("upgradeTower", "Upgrade Tower", disabledReason === null, disabledReason),
  });
};

const createSelectedBuildPad = (
  input: CreateUiViewModelInput,
): SelectedBuildPadViewModel | null => {
  if (input.selectedBuildPadId === null) {
    return null;
  }

  const pad = input.game.buildPads.find(({ id }) => id === input.selectedBuildPadId);
  if (pad === undefined) {
    return null;
  }

  const label = `Build Pad ${pad.id}`;
  if (pad.towerId === null) {
    return Object.freeze({
      kind: "empty",
      id: pad.id,
      label,
      buildOptions: createBuildOptions(pad, input.content, input.actionCapabilities.ordinaryIntent),
    });
  }

  const tower = input.game.towers.find(({ id }) => id === pad.towerId);
  if (tower === undefined) {
    throw new Error(`Build Pad "${pad.id}" references missing Tower ${pad.towerId}.`);
  }

  return Object.freeze({
    kind: "occupied",
    id: pad.id,
    label,
    tower: createTowerStats(tower, input.content, input.game.tick),
    upgrade: createUpgrade(tower, input.actionCapabilities.ordinaryIntent),
  });
};

const createWaveAction = (input: CreateUiViewModelInput): UiActionViewModel | null => {
  if (input.game.waveAction === null) {
    return null;
  }

  const label = input.game.waveAction.type === "startWave" ? "Start Wave" : "Start Next Wave";
  const disabledReason = getCombinedDisabledReason(
    input.game.waveAction.capability,
    input.actionCapabilities.ordinaryIntent,
  );

  return action(input.game.waveAction.type, label, disabledReason === null, disabledReason);
};

const createPauseAction = (input: CreateUiViewModelInput): UiActionViewModel =>
  input.actionCapabilities.resume.enabled
    ? action("resume", "Resume", true, null)
    : action(
        "pause",
        "Pause",
        input.actionCapabilities.pause.enabled,
        input.actionCapabilities.pause.disabledReason,
      );

const createOverlay = (
  status: GameStatus,
  pauseStatus: CreateUiViewModelInput["pauseStatus"],
  pauseAction: UiActionViewModel,
  restartAction: UiActionViewModel,
): OverlayViewModel | null => {
  if (pauseStatus === "paused") {
    return Object.freeze(
      Object.defineProperties(
        { title: "Pause" },
        {
          primaryAction: { value: pauseAction },
          restartAction: { value: restartAction },
        },
      ),
    ) as OverlayViewModel;
  }

  if (status === "victory" || status === "defeat") {
    return Object.freeze(
      Object.defineProperties(
        { title: status === "victory" ? "Victory" : "Defeat" },
        {
          primaryAction: { value: null },
          restartAction: { value: restartAction },
        },
      ),
    ) as OverlayViewModel;
  }

  return null;
};

export const createUiViewModel = (input: CreateUiViewModelInput): UiViewModel => {
  const enemyCount = input.game.pendingEnemyCount + input.game.activeEnemyCount;
  const pauseAction = createPauseAction(input);
  const restartAction = action(
    "restartGame",
    "Restart Game",
    input.actionCapabilities.restartGame.enabled,
    input.actionCapabilities.restartGame.disabledReason,
  );

  return Object.freeze({
    hud: Object.freeze({
      currency: input.game.currency,
      baseHealth: input.game.baseHealth,
      wave: `Wave ${input.game.currentWaveIndex + 1} / ${input.game.totalWaveCount}`,
      pendingEnemyCount: input.game.pendingEnemyCount,
      activeEnemyCount: input.game.activeEnemyCount,
      enemyCount,
      gameStatus: GAME_STATUS_LABELS[input.game.status],
    }),
    buildPads: Object.freeze(
      input.game.buildPads.map((pad) =>
        Object.freeze({
          id: pad.id,
          label: `Build Pad ${pad.id}`,
          selected: pad.id === input.selectedBuildPadId,
          occupied: pad.towerId !== null,
          enabled: input.actionCapabilities.selectBuildPad.enabled,
          disabledReason: input.actionCapabilities.selectBuildPad.disabledReason,
        }),
      ),
    ),
    selectedBuildPad: createSelectedBuildPad(input),
    waveAction: createWaveAction(input),
    pauseAction,
    restartAction,
    overlay: createOverlay(input.game.status, input.pauseStatus, pauseAction, restartAction),
  });
};
