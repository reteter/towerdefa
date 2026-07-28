import type {
  BuildPadDefinition,
  EnemyDefinition,
  GameContent,
  MapDefinition,
  Point,
  TowerDefinition,
  TowerLevelDefinition,
  WaveDefinition,
  WaveEntry,
} from "../../../src/content/schema.ts";
import { createGame } from "../../../src/simulation/public.ts";
import type {
  EnemyId,
  EnemyState,
  GameState,
  TowerId,
  TowerState,
} from "../../../src/simulation/public.ts";

export const FIXTURE_IDS = {
  towerTypes: {
    bolt: "bolt",
    cannon: "cannon",
  },
  enemyTypes: {
    grunt: "fixture-grunt",
    runner: "fixture-runner",
    armored: "fixture-armored",
  },
} as const;

export const buildPoint = (overrides: Partial<Point> = {}): Point => ({
  xPixels: 0,
  yPixels: 0,
  ...overrides,
});

export const buildPad = (
  id: BuildPadDefinition["id"],
  overrides: Partial<Omit<BuildPadDefinition, "id">> = {},
): BuildPadDefinition => ({
  id,
  xPixels: 50,
  yPixels: 50,
  ...overrides,
});

export const buildTowerLevel = (
  overrides: Partial<TowerLevelDefinition> = {},
): TowerLevelDefinition => ({
  level: 1,
  upgradeCostFromPreviousLevel: null,
  damage: 10,
  attackIntervalTicks: 10,
  rangePixels: 100,
  splashRadiusPixels: null,
  ...overrides,
});

export const buildTowerDefinition = (
  id: TowerDefinition["id"],
  overrides: Partial<Omit<TowerDefinition, "id">> = {},
): TowerDefinition => ({
  id,
  name: "Fixture Tower",
  roleLabel: "Fixture single-target damage",
  damageType: "light",
  buildCost: 50,
  levels: [
    buildTowerLevel(),
    buildTowerLevel({
      level: 2,
      upgradeCostFromPreviousLevel: 20,
      damage: 15,
    }),
    buildTowerLevel({
      level: 3,
      upgradeCostFromPreviousLevel: 30,
      damage: 20,
    }),
  ],
  ...overrides,
});

export const buildEnemyDefinition = (
  id: EnemyDefinition["id"],
  overrides: Partial<Omit<EnemyDefinition, "id">> = {},
): EnemyDefinition => ({
  id,
  name: "Fixture Enemy",
  maxHealth: 20,
  speedPixelsPerSecond: 20,
  reward: 5,
  leakDamage: 1,
  lightDamageArmor: 0,
  ...overrides,
});

export const buildWaveEntry = (
  enemyTypeId: WaveEntry["enemyTypeId"],
  overrides: Partial<Omit<WaveEntry, "enemyTypeId">> = {},
): WaveEntry => ({
  spawnTick: 0,
  enemyTypeId,
  ...overrides,
});

export const buildWaveDefinition = (
  id: WaveDefinition["id"],
  entries: readonly WaveEntry[],
): WaveDefinition => ({
  id,
  entries,
});

export const buildMapDefinition = (overrides: Partial<MapDefinition> = {}): MapDefinition => ({
  id: "fixture-map",
  widthPixels: 100,
  heightPixels: 100,
  pathCorridorWidthPixels: 10,
  path: {
    points: [buildPoint(), buildPoint({ xPixels: 100 })],
    lengthPixels: 100,
  },
  buildPads: [
    buildPad("B1", { xPixels: 10, yPixels: 20 }),
    buildPad("B2", { xPixels: 20, yPixels: 20 }),
    buildPad("B3", { xPixels: 30, yPixels: 20 }),
    buildPad("B4", { xPixels: 40, yPixels: 20 }),
    buildPad("B5", { xPixels: 50, yPixels: 20 }),
    buildPad("B6", { xPixels: 60, yPixels: 20 }),
    buildPad("B7", { xPixels: 70, yPixels: 20 }),
    buildPad("B8", { xPixels: 80, yPixels: 20 }),
  ],
  ...overrides,
});

export const buildGameContent = (overrides: Partial<GameContent> = {}): GameContent => {
  const boltTower = buildTowerDefinition(FIXTURE_IDS.towerTypes.bolt, {
    levels: [
      buildTowerLevel(),
      buildTowerLevel({
        level: 2,
        upgradeCostFromPreviousLevel: 20,
        damage: 15,
      }),
      buildTowerLevel({
        level: 3,
        upgradeCostFromPreviousLevel: 30,
        damage: 20,
      }),
    ],
  });
  const cannonTower = buildTowerDefinition(FIXTURE_IDS.towerTypes.cannon, {
    name: "Fixture Cannon",
    roleLabel: "Fixture Splash Damage",
    damageType: "heavy",
    buildCost: 70,
    levels: [
      buildTowerLevel({
        damage: 15,
        attackIntervalTicks: 20,
        splashRadiusPixels: 10,
      }),
      buildTowerLevel({
        level: 2,
        upgradeCostFromPreviousLevel: 25,
        damage: 20,
        attackIntervalTicks: 18,
        splashRadiusPixels: 12,
      }),
      buildTowerLevel({
        level: 3,
        upgradeCostFromPreviousLevel: 35,
        damage: 25,
        attackIntervalTicks: 16,
        splashRadiusPixels: 14,
      }),
    ],
  });
  const grunt = buildEnemyDefinition(FIXTURE_IDS.enemyTypes.grunt);
  const runner = buildEnemyDefinition(FIXTURE_IDS.enemyTypes.runner, {
    name: "Fixture Runner",
    maxHealth: 10,
    speedPixelsPerSecond: 40,
  });
  const armored = buildEnemyDefinition(FIXTURE_IDS.enemyTypes.armored, {
    name: "Fixture Armored Enemy",
    maxHealth: 40,
    lightDamageArmor: 3,
  });

  return {
    tickRate: 20,
    pathProgressUnitsPerPixel: 20,
    map: buildMapDefinition(),
    towers: {
      [boltTower.id]: boltTower,
      [cannonTower.id]: cannonTower,
    },
    enemies: {
      [grunt.id]: grunt,
      [runner.id]: runner,
      [armored.id]: armored,
    },
    waves: [
      buildWaveDefinition("fixture-wave-1", [buildWaveEntry(grunt.id)]),
      buildWaveDefinition("fixture-wave-2", [buildWaveEntry(runner.id)]),
      buildWaveDefinition("fixture-wave-3", [buildWaveEntry(armored.id)]),
      buildWaveDefinition("fixture-wave-4", [
        buildWaveEntry(grunt.id),
        buildWaveEntry(runner.id, { spawnTick: 1 }),
      ]),
      buildWaveDefinition("fixture-wave-5", [
        buildWaveEntry(armored.id),
        buildWaveEntry(grunt.id, { spawnTick: 1 }),
      ]),
    ],
    economy: {
      startingCurrency: 500,
      startingBaseHealth: 10,
    },
    ...overrides,
  };
};

export const buildTowerState = (
  id: TowerId,
  padId: TowerState["padId"],
  overrides: Partial<Omit<TowerState, "id" | "padId">> = {},
): TowerState => ({
  id,
  padId,
  towerTypeId: FIXTURE_IDS.towerTypes.bolt,
  level: 1,
  nextAttackTick: 0,
  ...overrides,
});

export const buildEnemyState = (
  id: EnemyId,
  overrides: Partial<Omit<EnemyState, "id">> = {},
): EnemyState => ({
  id,
  enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
  health: 20,
  pathProgressUnits: 0,
  ...overrides,
});

export const buildGameState = (
  overrides: Partial<GameState> = {},
  content: GameContent = buildGameContent(),
): GameState => ({
  ...createGame(content),
  ...overrides,
});
