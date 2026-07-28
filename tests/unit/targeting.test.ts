import { describe, expect, it } from "vitest";

import { selectTarget } from "../../src/simulation/systems/targeting.ts";
import {
  buildEnemyState,
  buildGameContent,
  buildGameState,
  buildTowerLevel,
  buildTowerState,
  FIXTURE_IDS,
} from "../simulation/fixtures/builders.ts";

const buildRangeContent = (rangePixels: number) => {
  const content = buildGameContent();
  const bolt = content.towers[FIXTURE_IDS.towerTypes.bolt]!;

  return buildGameContent({
    towers: {
      ...content.towers,
      [bolt.id]: {
        ...bolt,
        levels: [
          buildTowerLevel({ rangePixels }),
          buildTowerLevel({
            level: 2,
            upgradeCostFromPreviousLevel: 20,
            rangePixels,
          }),
          buildTowerLevel({
            level: 3,
            upgradeCostFromPreviousLevel: 30,
            rangePixels,
          }),
        ],
      },
    },
  });
};

describe("selectTarget", () => {
  it("includes an Active Enemy exactly on the Tower Range boundary", () => {
    const content = buildRangeContent(20);
    const tower = buildTowerState(1, "B1");
    const enemy = buildEnemyState(2, { pathProgressUnits: 10 * 20 });
    const state = buildGameState(
      {
        towers: { [tower.id]: tower },
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    expect(selectTarget(state, tower, content)).toEqual(enemy);
  });

  it("excludes an Active Enemy one fixed-point unit beyond the Tower Range", () => {
    const content = buildRangeContent(20);
    const tower = buildTowerState(1, "B1");
    const enemy = buildEnemyState(2, { pathProgressUnits: 10 * 20 + 1 });
    const state = buildGameState(
      {
        towers: { [tower.id]: tower },
        enemies: { [enemy.id]: enemy },
      },
      content,
    );

    expect(selectTarget(state, tower, content)).toBeNull();
  });

  it("selects the eligible Active Enemy with the greatest Path Progress", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1");
    const rearEnemy = buildEnemyState(2, { pathProgressUnits: 10 * 20 });
    const frontmostEnemy = buildEnemyState(3, { pathProgressUnits: 40 * 20 });
    const state = buildGameState(
      {
        towers: { [tower.id]: tower },
        enemies: {
          [rearEnemy.id]: rearEnemy,
          [frontmostEnemy.id]: frontmostEnemy,
        },
      },
      content,
    );

    expect(selectTarget(state, tower, content)).toEqual(frontmostEnemy);
  });

  it("breaks equal Path Progress ties by the lower spawn ID", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1");
    const laterSpawn = buildEnemyState(4_294_967_297, { pathProgressUnits: 20 * 20 });
    const earlierSpawn = buildEnemyState(4_294_967_296, { pathProgressUnits: 20 * 20 });
    const enemies = {
      [laterSpawn.id]: laterSpawn,
      [earlierSpawn.id]: earlierSpawn,
    };
    const state = buildGameState(
      {
        towers: { [tower.id]: tower },
        enemies,
      },
      content,
    );

    expect(Object.values(enemies)).toEqual([laterSpawn, earlierSpawn]);
    expect(selectTarget(state, tower, content)).toEqual(earlierSpawn);
  });

  it("fails fast when a Tower references an unknown Build Pad", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "missing-pad");
    const state = buildGameState({ towers: { [tower.id]: tower } }, content);

    expect(() => selectTarget(state, tower, content)).toThrow(
      "Tower 1 references unknown Build Pad missing-pad.",
    );
  });

  it("fails fast when a Tower references an unknown Tower type", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1", { towerTypeId: "missing-tower-type" });
    const state = buildGameState({ towers: { [tower.id]: tower } }, content);

    expect(() => selectTarget(state, tower, content)).toThrow(
      "Tower 1 references unknown Tower type or level missing-tower-type:1.",
    );
  });
});
