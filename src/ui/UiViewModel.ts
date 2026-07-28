import type { GameContent } from "../content/schema.ts";
import type {
  BuildPadId,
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

export interface UiActionViewModel {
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
}

const GAME_STATUS_LABELS: Readonly<Record<GameStatus, string>> = Object.freeze({
  preparation: "Preparation",
  defense: "Defense",
  intermission: "Intermission",
  victory: "Victory",
  defeat: "Defeat",
});

const action = (
  label: string,
  enabled: boolean,
  disabledReason: string | null,
): UiActionViewModel =>
  Object.freeze({
    label,
    enabled,
    disabledReason,
  });

const getEconomyDisabledReason = (
  status: GameStatus,
  pauseStatus: CreateUiViewModelInput["pauseStatus"],
): string | null => {
  if (pauseStatus === "paused") {
    return "Unavailable during Pause";
  }

  if (status === "victory" || status === "defeat") {
    return `Unavailable after ${GAME_STATUS_LABELS[status]}`;
  }

  return null;
};

const createBuildOptions = (
  game: GameView,
  content: GameContent,
  pauseStatus: CreateUiViewModelInput["pauseStatus"],
): readonly BuildOptionViewModel[] => {
  const statusReason = getEconomyDisabledReason(game.status, pauseStatus);

  return Object.freeze(
    Object.values(content.towers)
      .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0))
      .map((tower): BuildOptionViewModel => {
        const affordable = game.currency >= tower.buildCost;
        const disabledReason =
          statusReason ??
          (affordable ? null : `Not Affordable: requires ${tower.buildCost} Currency`);

        return Object.freeze({
          towerTypeId: tower.id,
          name: tower.name,
          roleLabel: tower.roleLabel,
          buildCost: tower.buildCost,
          affordable,
          action: action(`Build ${tower.name}`, disabledReason === null, disabledReason),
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
  game: GameView,
  content: GameContent,
  pauseStatus: CreateUiViewModelInput["pauseStatus"],
): UpgradeViewModel => {
  const definition = content.towers[tower.towerTypeId];

  if (definition === undefined) {
    throw new Error(`Tower ${tower.id} references missing Tower type "${tower.towerTypeId}".`);
  }

  const nextLevel = definition.levels.find((level) => level.level === tower.level + 1);
  if (nextLevel === undefined) {
    return Object.freeze({
      upgradeCost: null,
      affordable: null,
      maximumLevel: true,
      action: action("Upgrade Tower", false, "Max level"),
    });
  }

  const upgradeCost = nextLevel.upgradeCostFromPreviousLevel;
  if (upgradeCost === null) {
    throw new Error(
      `Tower type "${tower.towerTypeId}" level ${nextLevel.level} has no Upgrade Cost.`,
    );
  }

  const affordable = game.currency >= upgradeCost;
  const statusReason = getEconomyDisabledReason(game.status, pauseStatus);
  const disabledReason =
    statusReason ?? (affordable ? null : `Not Affordable: requires ${upgradeCost} Currency`);

  return Object.freeze({
    upgradeCost,
    affordable,
    maximumLevel: false,
    action: action("Upgrade Tower", disabledReason === null, disabledReason),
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
      buildOptions: createBuildOptions(input.game, input.content, input.pauseStatus),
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
    upgrade: createUpgrade(tower, input.game, input.content, input.pauseStatus),
  });
};

const createWaveAction = (
  game: GameView,
  pauseStatus: CreateUiViewModelInput["pauseStatus"],
): UiActionViewModel | null => {
  if (game.status !== "preparation" && game.status !== "intermission") {
    return null;
  }

  const label = game.status === "preparation" ? "Start Wave" : "Start Next Wave";
  const disabledReason = pauseStatus === "paused" ? "Unavailable during Pause" : null;

  return action(label, disabledReason === null, disabledReason);
};

const createPauseAction = (
  status: GameStatus,
  pauseStatus: CreateUiViewModelInput["pauseStatus"],
): UiActionViewModel => {
  if (pauseStatus === "paused") {
    return action("Resume", true, null);
  }

  if (status === "defense" || status === "intermission") {
    return action("Pause", true, null);
  }

  const disabledReason =
    status === "preparation"
      ? "Available during Defense or Intermission"
      : `Unavailable after ${GAME_STATUS_LABELS[status]}`;

  return action("Pause", false, disabledReason);
};

const createOverlay = (
  status: GameStatus,
  pauseStatus: CreateUiViewModelInput["pauseStatus"],
): OverlayViewModel | null => {
  if (pauseStatus === "paused") {
    return Object.freeze<OverlayViewModel>({ title: "Pause" });
  }

  if (status === "victory" || status === "defeat") {
    return Object.freeze<OverlayViewModel>({
      title: status === "victory" ? "Victory" : "Defeat",
    });
  }

  return null;
};

export const createUiViewModel = (input: CreateUiViewModelInput): UiViewModel => {
  const enemyCount = input.game.pendingEnemyCount + input.game.activeEnemyCount;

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
        }),
      ),
    ),
    selectedBuildPad: createSelectedBuildPad(input),
    waveAction: createWaveAction(input.game, input.pauseStatus),
    pauseAction: createPauseAction(input.game.status, input.pauseStatus),
    restartAction: action("Restart Game", true, null),
    overlay: createOverlay(input.game.status, input.pauseStatus),
  });
};
