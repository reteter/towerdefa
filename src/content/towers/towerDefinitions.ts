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
        damage: 12,
        attackIntervalTicks: 10,
        rangePixels: 150,
        splashRadiusPixels: null,
      },
      {
        level: 2,
        upgradeCostFromPreviousLevel: 70,
        damage: 18,
        attackIntervalTicks: 9,
        rangePixels: 160,
        splashRadiusPixels: null,
      },
      {
        level: 3,
        upgradeCostFromPreviousLevel: 110,
        damage: 28,
        attackIntervalTicks: 8,
        rangePixels: 175,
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
        damage: 34,
        attackIntervalTicks: 30,
        rangePixels: 135,
        splashRadiusPixels: 48,
      },
      {
        level: 2,
        upgradeCostFromPreviousLevel: 100,
        damage: 50,
        attackIntervalTicks: 27,
        rangePixels: 145,
        splashRadiusPixels: 55,
      },
      {
        level: 3,
        upgradeCostFromPreviousLevel: 150,
        damage: 74,
        attackIntervalTicks: 24,
        rangePixels: 160,
        splashRadiusPixels: 64,
      },
    ],
  }),
} satisfies Readonly<Record<string, TowerDefinition>>);
