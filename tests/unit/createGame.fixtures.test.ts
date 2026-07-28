import { describe, expect, it } from "vitest";

import { validateContent } from "../../src/content/validateContent.ts";
import {
  buildEnemyState,
  buildGameContent,
  buildTowerDefinition,
  buildTowerState,
} from "../simulation/fixtures/builders.ts";

describe("simulation fixture builders", () => {
  it("passes the project content validator with default data", () => {
    expect(validateContent(buildGameContent(), "fixture-builders.ts")).toEqual([]);
  });

  it("builds self-contained valid defaults without production content", () => {
    const content = buildGameContent();

    expect(content.map.buildPads).toHaveLength(8);
    expect(Object.values(content.towers)).toHaveLength(2);
    expect(Object.values(content.towers).every((tower) => tower.levels.length === 3)).toBe(true);
    expect(Object.values(content.enemies)).toHaveLength(3);
    expect(content.waves).toHaveLength(5);
    expect(
      content.waves
        .flatMap((wave) => wave.entries)
        .every((entry) => content.enemies[entry.enemyTypeId] !== undefined),
    ).toBe(true);
  });

  it("keeps order-sensitive entity IDs explicit at builder call sites", () => {
    expect(buildEnemyState(7)).toMatchObject({ id: 7 });
    expect(buildTowerState(11, "B3")).toMatchObject({ id: 11, padId: "B3" });
  });

  it("builds a valid contiguous three-level Tower Definition by default", () => {
    expect(buildTowerDefinition("fixture-default").levels.map(({ level }) => level)).toEqual([
      1, 2, 3,
    ]);
  });

  it("allows a test to override canonical defaults with custom Tower IDs", () => {
    const customTower = buildTowerDefinition("custom-tower");
    const content = buildGameContent({
      towers: {
        [customTower.id]: customTower,
      },
    });

    expect(content.towers).toEqual({ "custom-tower": customTower });
  });
});
