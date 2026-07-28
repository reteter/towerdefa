import type { TowerDefinition, TowerLevelDefinition } from "../schema.ts";

function freezeTower(definition: TowerDefinition): TowerDefinition {
  const levels = Object.freeze(
    definition.levels.map((level) => Object.freeze(level) satisfies TowerLevelDefinition),
  );

  return Object.freeze({ ...definition, levels });
}

export const towerDefinitions = Object.freeze({
  bolt: freezeTower({
    id: "bolt",
    name: "Bolt Tower",
    roleLabel: "Fast single-target damage",
    damageType: "light",
    buildCost: 80,
    levels: [
      {
        level: 1,
        upgradeCostFromPreviousLevel: null,
        damage: 25,
        attackIntervalTicks: 7,
        rangePixels: 220,
        splashRadiusPixels: null,
      },
      {
        level: 2,
        upgradeCostFromPreviousLevel: 70,
        damage: 38,
        attackIntervalTicks: 6,
        rangePixels: 230,
        splashRadiusPixels: null,
      },
      {
        level: 3,
        upgradeCostFromPreviousLevel: 110,
        damage: 55,
        attackIntervalTicks: 5,
        rangePixels: 240,
        splashRadiusPixels: null,
      },
    ],
  }),
  cannon: freezeTower({
    id: "cannon",
    name: "Cannon Tower",
    roleLabel: "Slower area damage; ignores armor",
    damageType: "heavy",
    buildCost: 140,
    levels: [
      {
        level: 1,
        upgradeCostFromPreviousLevel: null,
        damage: 60,
        attackIntervalTicks: 20,
        rangePixels: 200,
        splashRadiusPixels: 80,
      },
      {
        level: 2,
        upgradeCostFromPreviousLevel: 100,
        damage: 85,
        attackIntervalTicks: 18,
        rangePixels: 220,
        splashRadiusPixels: 95,
      },
      {
        level: 3,
        upgradeCostFromPreviousLevel: 150,
        damage: 120,
        attackIntervalTicks: 16,
        rangePixels: 240,
        splashRadiusPixels: 110,
      },
    ],
  }),
} satisfies Readonly<Record<string, TowerDefinition>>);
