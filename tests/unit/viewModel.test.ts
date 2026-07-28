import { describe, expect, it } from "vitest";

import { gameContent } from "../../src/content/gameContent.ts";
import { createGame, createGameView } from "../../src/simulation/public.ts";
import { createUiViewModel } from "../../src/ui/UiViewModel.ts";

describe("createUiViewModel", () => {
  it("maps the Preparation HUD, Wave action, and both empty Build Pad offers", () => {
    const game = createGameView(createGame(gameContent), gameContent);

    const model = createUiViewModel({
      game,
      content: gameContent,
      selectedBuildPadId: "B1",
      pauseStatus: "active",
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
      label: "Start Wave",
      enabled: true,
      disabledReason: null,
    });
    expect(model.pauseAction).toEqual({
      label: "Pause",
      enabled: false,
      disabledReason: "Available during Defense or Intermission",
    });
    expect(model.restartAction).toEqual({
      label: "Restart Game",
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
});
