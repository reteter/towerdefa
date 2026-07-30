import { describe, expect, it } from "vitest";

import { createApplicationActionCapabilities } from "../../src/app/ports.ts";
import { gameContent } from "../../src/content/gameContent.ts";
import {
  createGame,
  createGameView,
  type GameState,
  type GameView,
} from "../../src/simulation/public.ts";
import { createUiViewModel } from "../../src/ui/UiViewModel.ts";

const createView = (overrides: Partial<GameState> = {}): GameView => {
  const initialState = createGame(gameContent);
  const state: GameState = {
    ...initialState,
    ...overrides,
    wave: {
      ...initialState.wave,
      ...overrides.wave,
    },
  };

  return createGameView(state, gameContent);
};

describe("createUiViewModel", () => {
  it("maps the Preparation HUD, Wave action, and both empty Build Pad offers", () => {
    const game = createGameView(createGame(gameContent), gameContent);

    const model = createUiViewModel({
      game,
      content: gameContent,
      selectedBuildPadId: "B1",
      pauseStatus: "active",
      actionCapabilities: createApplicationActionCapabilities("preparation", "active"),
    });

    expect(model.hud).toEqual({
      currency: 240,
      baseHealth: 20,
      wave: "Wave 1 / 5",
      pendingEnemyCount: 10,
      activeEnemyCount: 0,
      enemyCount: 10,
      gameStatus: "Preparation",
    });
    expect(model.waveAction).toEqual({
      id: "startWave",
      label: "Start Wave",
      enabled: true,
      disabledReason: null,
    });
    expect(model.pauseAction).toEqual({
      id: "pause",
      label: "Pause",
      enabled: false,
      disabledReason: "Available during Defense or Intermission",
    });
    expect(model.restartAction).toEqual({
      id: "restartGame",
      label: "Restart Game",
      enabled: true,
      disabledReason: null,
    });
    expect(model.buildPads[0]).toEqual({
      id: "B1",
      label: "Build Pad B1",
      selected: true,
      occupied: false,
      enabled: true,
      disabledReason: null,
    });
    expect(model.selectedBuildPad).toMatchObject({
      kind: "empty",
      id: "B1",
      label: "Build Pad B1",
      buildOptions: [
        {
          towerTypeId: "bolt",
          name: "Bolt Tower",
          roleLabel: "Fast single-target damage",
          buildCost: 80,
          affordable: true,
          action: {
            label: "Build Bolt Tower",
            enabled: true,
            disabledReason: null,
          },
        },
        {
          towerTypeId: "cannon",
          name: "Cannon Tower",
          roleLabel: "Slower area damage; ignores armor",
          buildCost: 140,
          affordable: true,
          action: {
            label: "Build Cannon Tower",
            enabled: true,
            disabledReason: null,
          },
        },
      ],
    });
    expect(model.overlay).toBeNull();
    expect(Object.isFrozen(model)).toBe(true);
    expect(Object.isFrozen(model.selectedBuildPad)).toBe(true);
  });

  it("maps selected Tower stats and an unaffordable Upgrade Cost from content", () => {
    const model = createUiViewModel({
      game: createView({
        tick: 40,
        status: "defense",
        currency: 99,
        towers: {
          1: {
            id: 1,
            padId: "B3",
            towerTypeId: "cannon",
            level: 2,
            nextAttackTick: 54,
          },
        },
      }),
      content: gameContent,
      selectedBuildPadId: "B3",
      pauseStatus: "active",
      actionCapabilities: createApplicationActionCapabilities("defense", "active"),
    });

    expect(model.selectedBuildPad).toEqual({
      kind: "occupied",
      id: "B3",
      label: "Build Pad B3",
      tower: {
        id: 1,
        towerTypeId: "cannon",
        name: "Cannon Tower",
        roleLabel: "Slower area damage; ignores armor",
        level: 2,
        damageType: "heavy",
        damageTypeLabel: "Heavy Damage",
        damage: 85,
        attackIntervalTicks: 18,
        attackIntervalSeconds: 0.9,
        rangePixels: 220,
        splashRadiusPixels: 95,
        cooldownTicksRemaining: 14,
      },
      upgrade: {
        upgradeCost: 150,
        affordable: false,
        maximumLevel: false,
        action: {
          id: "upgradeTower",
          label: "Upgrade Tower",
          enabled: false,
          disabledReason: "Not Affordable: requires 150 Currency",
        },
      },
    });
  });

  it("exposes immutable enumerable semantic action IDs independently from labels", () => {
    const preparation = createUiViewModel({
      game: createView(),
      content: gameContent,
      selectedBuildPadId: "B1",
      pauseStatus: "active",
      actionCapabilities: createApplicationActionCapabilities("preparation", "active"),
    });
    const intermission = createUiViewModel({
      game: createView({
        status: "intermission",
        wave: { elapsedTicks: 0, nextEntryIndex: 0, intermissionTicksRemaining: 240 },
      }),
      content: gameContent,
      selectedBuildPadId: "B1",
      pauseStatus: "active",
      actionCapabilities: createApplicationActionCapabilities("intermission", "active"),
    });
    const paused = createUiViewModel({
      game: createView({ status: "defense" }),
      content: gameContent,
      selectedBuildPadId: "B1",
      pauseStatus: "paused",
      actionCapabilities: createApplicationActionCapabilities("defense", "paused"),
    });
    const build = preparation.selectedBuildPad;
    expect(build?.kind).toBe("empty");
    if (build?.kind !== "empty") return;
    const firstBuildOption = build.buildOptions[0];
    expect(firstBuildOption).toBeDefined();
    if (firstBuildOption === undefined) return;
    expect({ ...firstBuildOption.action }).toMatchObject({ id: "buildTower" });
    expect(Object.keys(firstBuildOption.action)).toContain("id");
    expect(preparation.waveAction).toMatchObject({ id: "startWave" });
    expect(intermission.waveAction).toMatchObject({ id: "startNextWave" });
    expect(preparation.pauseAction).toMatchObject({ id: "pause" });
    expect(paused.pauseAction).toMatchObject({ id: "resume" });
    expect(preparation.restartAction).toMatchObject({ id: "restartGame" });
    expect(paused.overlay).toEqual({
      title: "Pause",
      primaryAction: paused.pauseAction,
      restartAction: paused.restartAction,
    });
    expect(Object.keys(paused.overlay ?? {})).toEqual(["title", "primaryAction", "restartAction"]);
    expect(Object.isFrozen(paused.overlay?.restartAction)).toBe(true);
    expect(
      JSON.parse(JSON.stringify({ waveAction: intermission.waveAction, overlay: paused.overlay })),
    ).toEqual({
      waveAction: {
        id: "startNextWave",
        label: "Start Next Wave",
        enabled: true,
        disabledReason: null,
      },
      overlay: {
        title: "Pause",
        primaryAction: { id: "resume", label: "Resume", enabled: true, disabledReason: null },
        restartAction: {
          id: "restartGame",
          label: "Restart Game",
          enabled: true,
          disabledReason: null,
        },
      },
    });
  });

  it("shows Max level for a level 3 Tower regardless of Currency", () => {
    const model = createUiViewModel({
      game: createView({
        currency: 0,
        towers: {
          1: {
            id: 1,
            padId: "B1",
            towerTypeId: "bolt",
            level: 3,
            nextAttackTick: 0,
          },
        },
      }),
      content: gameContent,
      selectedBuildPadId: "B1",
      pauseStatus: "active",
      actionCapabilities: createApplicationActionCapabilities("preparation", "active"),
    });

    expect(model.selectedBuildPad).toMatchObject({
      kind: "occupied",
      upgrade: {
        upgradeCost: null,
        affordable: null,
        maximumLevel: true,
        action: {
          label: "Upgrade Tower",
          enabled: false,
          disabledReason: "Max level",
        },
      },
    });
  });

  it("maps exact and one-Currency-short Build and Upgrade affordability boundaries", () => {
    const buildModel = (currency: number) =>
      createUiViewModel({
        game: createView({ currency }),
        content: gameContent,
        selectedBuildPadId: "B1",
        pauseStatus: "active",
        actionCapabilities: createApplicationActionCapabilities("preparation", "active"),
      });
    const upgradeModel = (currency: number) =>
      createUiViewModel({
        game: createView({
          currency,
          towers: {
            1: {
              id: 1,
              padId: "B1",
              towerTypeId: "bolt",
              level: 1,
              nextAttackTick: 0,
            },
          },
        }),
        content: gameContent,
        selectedBuildPadId: "B1",
        pauseStatus: "active",
        actionCapabilities: createApplicationActionCapabilities("preparation", "active"),
      });

    const exactBuildPad = buildModel(80).selectedBuildPad;
    const oneShortBuildPad = buildModel(79).selectedBuildPad;
    expect(exactBuildPad?.kind).toBe("empty");
    expect(oneShortBuildPad?.kind).toBe("empty");
    if (exactBuildPad?.kind === "empty" && oneShortBuildPad?.kind === "empty") {
      expect(exactBuildPad.buildOptions[0]).toMatchObject({
        towerTypeId: "bolt",
        affordable: true,
        action: { enabled: true, disabledReason: null },
      });
      expect(oneShortBuildPad.buildOptions[0]).toMatchObject({
        towerTypeId: "bolt",
        affordable: false,
        action: {
          enabled: false,
          disabledReason: "Not Affordable: requires 80 Currency",
        },
      });
    }
    expect(upgradeModel(70).selectedBuildPad).toMatchObject({
      kind: "occupied",
      upgrade: {
        upgradeCost: 70,
        affordable: true,
        action: { enabled: true, disabledReason: null },
      },
    });
    expect(upgradeModel(69).selectedBuildPad).toMatchObject({
      kind: "occupied",
      upgrade: {
        upgradeCost: 70,
        affordable: false,
        action: {
          enabled: false,
          disabledReason: "Not Affordable: requires 70 Currency",
        },
      },
    });
  });

  it.each([
    {
      status: "defense" as const,
      pauseStatus: "paused" as const,
      disabledReason: "Unavailable during Pause",
    },
    {
      status: "victory" as const,
      pauseStatus: "active" as const,
      disabledReason: "Unavailable after Victory",
    },
    {
      status: "defeat" as const,
      pauseStatus: "active" as const,
      disabledReason: "Unavailable after Defeat",
    },
  ])(
    "maps Upgrade Tower disabled reason during $status while $pauseStatus",
    ({ status, pauseStatus, disabledReason }) => {
      const model = createUiViewModel({
        game: createView({
          status,
          towers: {
            1: {
              id: 1,
              padId: "B1",
              towerTypeId: "bolt",
              level: 1,
              nextAttackTick: 0,
            },
          },
        }),
        content: gameContent,
        selectedBuildPadId: "B1",
        pauseStatus,
        actionCapabilities: createApplicationActionCapabilities(status, pauseStatus),
      });

      expect(model.selectedBuildPad).toMatchObject({
        kind: "occupied",
        upgrade: {
          action: {
            label: "Upgrade Tower",
            enabled: false,
            disabledReason,
          },
        },
      });
    },
  );

  it.each([
    {
      status: "preparation" as const,
      pauseStatus: "active" as const,
      waveAction: { label: "Start Wave", enabled: true, disabledReason: null },
      pauseAction: {
        label: "Pause",
        enabled: false,
        disabledReason: "Available during Defense or Intermission",
      },
      buildDisabledReason: null,
      overlay: null,
    },
    {
      status: "defense" as const,
      pauseStatus: "active" as const,
      waveAction: null,
      pauseAction: { label: "Pause", enabled: true, disabledReason: null },
      buildDisabledReason: null,
      overlay: null,
    },
    {
      status: "intermission" as const,
      pauseStatus: "active" as const,
      waveAction: { label: "Start Next Wave", enabled: true, disabledReason: null },
      pauseAction: { label: "Pause", enabled: true, disabledReason: null },
      buildDisabledReason: null,
      overlay: null,
    },
    {
      status: "defense" as const,
      pauseStatus: "paused" as const,
      waveAction: null,
      pauseAction: { label: "Resume", enabled: true, disabledReason: null },
      buildDisabledReason: "Unavailable during Pause",
      overlay: { title: "Pause" },
    },
    {
      status: "intermission" as const,
      pauseStatus: "paused" as const,
      waveAction: {
        label: "Start Next Wave",
        enabled: false,
        disabledReason: "Unavailable during Pause",
      },
      pauseAction: { label: "Resume", enabled: true, disabledReason: null },
      buildDisabledReason: "Unavailable during Pause",
      overlay: { title: "Pause" },
    },
    {
      status: "victory" as const,
      pauseStatus: "active" as const,
      waveAction: null,
      pauseAction: { label: "Pause", enabled: false, disabledReason: "Unavailable after Victory" },
      buildDisabledReason: "Unavailable after Victory",
      overlay: { title: "Victory" },
    },
    {
      status: "defeat" as const,
      pauseStatus: "active" as const,
      waveAction: null,
      pauseAction: { label: "Pause", enabled: false, disabledReason: "Unavailable after Defeat" },
      buildDisabledReason: "Unavailable after Defeat",
      overlay: { title: "Defeat" },
    },
  ])(
    "maps actions and reason text for $status while $pauseStatus",
    ({ status, pauseStatus, waveAction, pauseAction, buildDisabledReason, overlay }) => {
      const model = createUiViewModel({
        game: createView({
          status,
          wave: {
            elapsedTicks: 0,
            nextEntryIndex: 0,
            intermissionTicksRemaining: status === "intermission" ? 240 : 0,
          },
        }),
        content: gameContent,
        selectedBuildPadId: "B1",
        pauseStatus,
        actionCapabilities: createApplicationActionCapabilities(status, pauseStatus),
      });

      if (waveAction === null) expect(model.waveAction).toBeNull();
      else expect(model.waveAction).toMatchObject(waveAction);
      expect(model.pauseAction).toMatchObject(pauseAction);
      expect(model.restartAction).toMatchObject({
        label: "Restart Game",
        enabled: true,
        disabledReason: null,
      });
      if (overlay === null) expect(model.overlay).toBeNull();
      else expect(model.overlay).toMatchObject(overlay);
      expect(model.buildPads[0]).toMatchObject({
        enabled: buildDisabledReason === null,
        disabledReason: buildDisabledReason,
      });
      expect(model.selectedBuildPad?.kind).toBe("empty");
      if (model.selectedBuildPad?.kind === "empty") {
        expect(model.selectedBuildPad.buildOptions[0]).toMatchObject({
          towerTypeId: "bolt",
          action: {
            enabled: buildDisabledReason === null,
            disabledReason: buildDisabledReason,
          },
        });
      }
    },
  );
});
