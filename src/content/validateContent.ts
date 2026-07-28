export interface ContentValidationIssue {
  readonly file: string;
  readonly contentId: string;
  readonly path: string;
  readonly message: string;
}

interface ValidationContext {
  readonly file: string;
  readonly issues: ContentValidationIssue[];
}

interface IntegerPoint {
  readonly xPixels: number;
  readonly yPixels: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonemptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Number.isInteger(value);
}

function isPositiveInteger(value: unknown): value is number {
  return isFiniteInteger(value) && value > 0;
}

function report(
  context: ValidationContext,
  contentId: string,
  path: string,
  message: string,
): void {
  context.issues.push(Object.freeze({ file: context.file, contentId, path, message }));
}

function requirePositiveInteger(
  context: ValidationContext,
  contentId: string,
  path: string,
  value: unknown,
): value is number {
  if (!isPositiveInteger(value)) {
    report(context, contentId, path, "must be a finite positive integer");
    return false;
  }
  return true;
}

function validateBuildPads(
  context: ValidationContext,
  map: Record<string, unknown>,
  mapId: string,
): void {
  const buildPads = map["buildPads"];
  if (!Array.isArray(buildPads)) {
    report(context, mapId, "map.buildPads", "must be an array of exactly 8 Build Pads");
    return;
  }
  if (buildPads.length !== 8) {
    report(
      context,
      mapId,
      "map.buildPads",
      `must contain exactly 8 Build Pads; received ${buildPads.length}`,
    );
  }

  const ids = new Set<string>();
  buildPads.forEach((buildPad, index) => {
    const path = `map.buildPads[${index}]`;
    if (!isRecord(buildPad)) {
      report(context, mapId, path, "must be a Build Pad object");
      return;
    }

    if (!isNonemptyString(buildPad["id"])) {
      report(context, mapId, `${path}.id`, "must be a nonempty stable Build Pad ID");
    } else if (ids.has(buildPad["id"])) {
      report(context, mapId, `${path}.id`, `duplicates Build Pad ID "${buildPad["id"]}"`);
    } else {
      ids.add(buildPad["id"]);
    }

    for (const property of ["xPixels", "yPixels"] as const) {
      if (!isFiniteInteger(buildPad[property])) {
        report(context, mapId, `${path}.${property}`, "must be a finite integer");
      }
    }

    if (
      isFiniteInteger(buildPad["xPixels"]) &&
      isFiniteInteger(buildPad["yPixels"]) &&
      isPositiveInteger(map["widthPixels"]) &&
      isPositiveInteger(map["heightPixels"]) &&
      (buildPad["xPixels"] < 0 ||
        buildPad["xPixels"] > map["widthPixels"] ||
        buildPad["yPixels"] < 0 ||
        buildPad["yPixels"] > map["heightPixels"])
    ) {
      report(context, mapId, path, "must be inside the Map");
    }
  });
}

function readPathPoint(
  context: ValidationContext,
  mapId: string,
  point: unknown,
  index: number,
): IntegerPoint | undefined {
  const path = `map.path.points[${index}]`;
  if (!isRecord(point)) {
    report(context, mapId, path, "must be a Path point object");
    return undefined;
  }
  if (!isFiniteInteger(point["xPixels"])) {
    report(context, mapId, `${path}.xPixels`, "must be a finite integer");
  }
  if (!isFiniteInteger(point["yPixels"])) {
    report(context, mapId, `${path}.yPixels`, "must be a finite integer");
  }
  if (!isFiniteInteger(point["xPixels"]) || !isFiniteInteger(point["yPixels"])) {
    return undefined;
  }
  return { xPixels: point["xPixels"], yPixels: point["yPixels"] };
}

function validatePath(
  context: ValidationContext,
  map: Record<string, unknown>,
  mapId: string,
): void {
  const path = map["path"];
  if (!isRecord(path)) {
    report(context, mapId, "map.path", "must be a Path object");
    return;
  }

  requirePositiveInteger(context, mapId, "map.path.lengthPixels", path["lengthPixels"]);
  const points = path["points"];
  if (!Array.isArray(points) || points.length < 2) {
    report(context, mapId, "map.path.points", "must contain at least 2 Path points");
    return;
  }

  const integerPoints = points.map((point, index) => readPathPoint(context, mapId, point, index));
  integerPoints.forEach((point, index) => {
    if (
      index > 0 &&
      point !== undefined &&
      isPositiveInteger(map["widthPixels"]) &&
      isPositiveInteger(map["heightPixels"]) &&
      (point.xPixels < 0 ||
        point.xPixels > map["widthPixels"] ||
        point.yPixels < 0 ||
        point.yPixels > map["heightPixels"])
    ) {
      report(
        context,
        mapId,
        `map.path.points[${index}]`,
        "must be inside the Map; only the Spawn point may be off-board",
      );
    }
  });

  let measuredLength = 0;
  let geometryIsValid = integerPoints.every((point) => point !== undefined);
  for (let index = 1; index < integerPoints.length; index += 1) {
    const previous = integerPoints[index - 1];
    const current = integerPoints[index];
    if (previous === undefined || current === undefined) {
      continue;
    }
    const deltaX = Math.abs(current.xPixels - previous.xPixels);
    const deltaY = Math.abs(current.yPixels - previous.yPixels);
    if (deltaX === 0 && deltaY === 0) {
      report(context, mapId, `map.path.points[${index}]`, "must not duplicate the previous point");
      geometryIsValid = false;
    } else if (deltaX > 0 && deltaY > 0) {
      report(context, mapId, `map.path.points[${index}]`, "must form an axis-aligned Path segment");
      geometryIsValid = false;
    } else {
      measuredLength += deltaX + deltaY;
    }
  }

  if (
    geometryIsValid &&
    isPositiveInteger(path["lengthPixels"]) &&
    path["lengthPixels"] !== measuredLength
  ) {
    report(
      context,
      mapId,
      "map.path.lengthPixels",
      `declares ${path["lengthPixels"]} pixels but the Path geometry measures ${measuredLength} pixels`,
    );
  }
}

function validateMap(context: ValidationContext, mapValue: unknown): void {
  if (!isRecord(mapValue)) {
    report(context, "content", "map", "must contain exactly one Map object");
    return;
  }
  const mapId = isNonemptyString(mapValue["id"]) ? mapValue["id"] : "<unknown-map>";
  if (!isNonemptyString(mapValue["id"])) {
    report(context, mapId, "map.id", "must be a nonempty stable Map ID");
  }
  for (const property of ["widthPixels", "heightPixels", "pathCorridorWidthPixels"] as const) {
    requirePositiveInteger(context, mapId, `map.${property}`, mapValue[property]);
  }
  validateBuildPads(context, mapValue, mapId);
  validatePath(context, mapValue, mapId);
}

function validateTowerLevels(
  context: ValidationContext,
  tower: Record<string, unknown>,
  towerKey: string,
  towerId: string,
): void {
  const levels = tower["levels"];
  if (!Array.isArray(levels)) {
    report(context, towerId, `towers.${towerKey}.levels`, "must be an array of Tower Levels");
    return;
  }

  const levelNumbers = levels.map((level) => (isRecord(level) ? level["level"] : undefined));
  if (
    levelNumbers.length !== 3 ||
    levelNumbers[0] !== 1 ||
    levelNumbers[1] !== 2 ||
    levelNumbers[2] !== 3
  ) {
    report(
      context,
      towerId,
      `towers.${towerKey}.levels`,
      "must contain contiguous Tower Levels 1, 2, and 3 exactly once",
    );
  }

  levels.forEach((level, index) => {
    const path = `towers.${towerKey}.levels[${index}]`;
    if (!isRecord(level)) {
      report(context, towerId, path, "must be a Tower Level object");
      return;
    }
    for (const property of ["damage", "attackIntervalTicks", "rangePixels"] as const) {
      requirePositiveInteger(context, towerId, `${path}.${property}`, level[property]);
    }

    if (index === 0) {
      if (level["upgradeCostFromPreviousLevel"] !== null) {
        report(
          context,
          towerId,
          `${path}.upgradeCostFromPreviousLevel`,
          "must be null for Tower Level 1",
        );
      }
    } else {
      requirePositiveInteger(
        context,
        towerId,
        `${path}.upgradeCostFromPreviousLevel`,
        level["upgradeCostFromPreviousLevel"],
      );
    }

    if (level["splashRadiusPixels"] !== null && !isPositiveInteger(level["splashRadiusPixels"])) {
      report(
        context,
        towerId,
        `${path}.splashRadiusPixels`,
        "must be null or a finite positive integer",
      );
    }
    if (tower["damageType"] === "light" && level["splashRadiusPixels"] !== null) {
      report(context, towerId, `${path}.splashRadiusPixels`, "must be null for Light Damage");
    }
    if (tower["damageType"] === "heavy" && !isPositiveInteger(level["splashRadiusPixels"])) {
      report(
        context,
        towerId,
        `${path}.splashRadiusPixels`,
        "must be a finite positive integer for Heavy Damage",
      );
    }
  });
}

function validateTowers(
  context: ValidationContext,
  towersValue: unknown,
): Map<string, Record<string, unknown>> {
  const towers = new Map<string, Record<string, unknown>>();
  if (!isRecord(towersValue)) {
    report(context, "towers", "towers", "must contain exactly 2 Tower types; received 0");
    return towers;
  }

  const towerCount = Object.keys(towersValue).length;
  if (towerCount !== 2) {
    report(
      context,
      "towers",
      "towers",
      `must contain exactly 2 Tower types; received ${towerCount}`,
    );
  }

  const ids = new Set<string>();
  for (const [towerKey, tower] of Object.entries(towersValue)) {
    if (!isRecord(tower)) {
      report(context, towerKey, `towers.${towerKey}`, "must be a Tower definition object");
      continue;
    }
    const towerId = isNonemptyString(tower["id"]) ? tower["id"] : towerKey;
    if (!isNonemptyString(tower["id"])) {
      report(context, towerId, `towers.${towerKey}.id`, "must be a nonempty stable Tower type ID");
    } else {
      if (ids.has(tower["id"])) {
        report(
          context,
          towerId,
          `towers.${towerKey}.id`,
          `duplicates Tower type ID "${tower["id"]}"`,
        );
      }
      ids.add(tower["id"]);
      towers.set(tower["id"], tower);
      if (tower["id"] !== towerKey) {
        report(context, towerId, `towers.${towerKey}.id`, `must match record key "${towerKey}"`);
      }
    }

    for (const property of ["name", "roleLabel"] as const) {
      if (!isNonemptyString(tower[property])) {
        report(context, towerId, `towers.${towerKey}.${property}`, "must be a nonempty string");
      }
    }
    if (tower["damageType"] !== "light" && tower["damageType"] !== "heavy") {
      report(
        context,
        towerId,
        `towers.${towerKey}.damageType`,
        'must be either "light" or "heavy"',
      );
    }
    requirePositiveInteger(context, towerId, `towers.${towerKey}.buildCost`, tower["buildCost"]);
    validateTowerLevels(context, tower, towerKey, towerId);
  }
  return towers;
}

function validateEnemies(
  context: ValidationContext,
  enemiesValue: unknown,
): Map<string, Record<string, unknown>> {
  const enemies = new Map<string, Record<string, unknown>>();
  if (!isRecord(enemiesValue)) {
    report(context, "enemies", "enemies", "must contain exactly 3 Enemy types; received 0");
    return enemies;
  }

  const enemyCount = Object.keys(enemiesValue).length;
  if (enemyCount !== 3) {
    report(
      context,
      "enemies",
      "enemies",
      `must contain exactly 3 Enemy types; received ${enemyCount}`,
    );
  }

  const ids = new Set<string>();
  for (const [enemyKey, enemy] of Object.entries(enemiesValue)) {
    if (!isRecord(enemy)) {
      report(context, enemyKey, `enemies.${enemyKey}`, "must be an Enemy definition object");
      continue;
    }
    const enemyId = isNonemptyString(enemy["id"]) ? enemy["id"] : enemyKey;
    if (!isNonemptyString(enemy["id"])) {
      report(context, enemyId, `enemies.${enemyKey}.id`, "must be a nonempty stable Enemy type ID");
    } else {
      if (ids.has(enemy["id"])) {
        report(
          context,
          enemyId,
          `enemies.${enemyKey}.id`,
          `duplicates Enemy type ID "${enemy["id"]}"`,
        );
      }
      ids.add(enemy["id"]);
      enemies.set(enemy["id"], enemy);
      if (enemy["id"] !== enemyKey) {
        report(context, enemyId, `enemies.${enemyKey}.id`, `must match record key "${enemyKey}"`);
      }
    }

    if (!isNonemptyString(enemy["name"])) {
      report(context, enemyId, `enemies.${enemyKey}.name`, "must be a nonempty string");
    }
    for (const property of ["maxHealth", "speedPixelsPerSecond", "reward", "leakDamage"] as const) {
      requirePositiveInteger(context, enemyId, `enemies.${enemyKey}.${property}`, enemy[property]);
    }
    if (!isFiniteInteger(enemy["lightDamageArmor"]) || enemy["lightDamageArmor"] < 0) {
      report(
        context,
        enemyId,
        `enemies.${enemyKey}.lightDamageArmor`,
        "must be a finite nonnegative integer",
      );
    }
  }
  return enemies;
}

function validateWaves(
  context: ValidationContext,
  wavesValue: unknown,
  enemies: ReadonlyMap<string, Record<string, unknown>>,
): readonly Record<string, unknown>[] {
  if (!Array.isArray(wavesValue)) {
    report(context, "waves", "waves", "must contain exactly 5 ordered Waves; received 0");
    return [];
  }
  if (wavesValue.length !== 5) {
    report(
      context,
      "waves",
      "waves",
      `must contain exactly 5 ordered Waves; received ${wavesValue.length}`,
    );
  }

  const waves: Record<string, unknown>[] = [];
  const waveIds = new Set<string>();
  const usedEnemyIds = new Set<string>();
  wavesValue.forEach((wave, waveIndex) => {
    if (!isRecord(wave)) {
      report(context, `<wave-${waveIndex}>`, `waves[${waveIndex}]`, "must be a Wave object");
      return;
    }
    waves.push(wave);
    const waveId = isNonemptyString(wave["id"]) ? wave["id"] : `<wave-${waveIndex}>`;
    if (!isNonemptyString(wave["id"])) {
      report(context, waveId, `waves[${waveIndex}].id`, "must be a nonempty stable Wave ID");
    } else if (waveIds.has(wave["id"])) {
      report(context, waveId, `waves[${waveIndex}].id`, `duplicates Wave ID "${wave["id"]}"`);
    } else {
      waveIds.add(wave["id"]);
    }

    const entries = wave["entries"];
    if (!Array.isArray(entries) || entries.length === 0) {
      report(context, waveId, `waves[${waveIndex}].entries`, "must contain at least one Spawn");
      return;
    }
    let previousSpawnTick = -1;
    entries.forEach((entry, entryIndex) => {
      const path = `waves[${waveIndex}].entries[${entryIndex}]`;
      if (!isRecord(entry)) {
        report(context, waveId, path, "must be a Wave entry object");
        return;
      }
      const spawnTick = entry["spawnTick"];
      if (!isFiniteInteger(spawnTick) || spawnTick < 0) {
        report(context, waveId, `${path}.spawnTick`, "must be a nonnegative integer");
      }
      if (typeof spawnTick === "number" && spawnTick < previousSpawnTick) {
        report(
          context,
          waveId,
          `${path}.spawnTick`,
          "must be sorted in nondecreasing content order",
        );
      }
      if (typeof spawnTick === "number" && Number.isFinite(spawnTick)) {
        previousSpawnTick = spawnTick;
      }

      if (!isNonemptyString(entry["enemyTypeId"])) {
        report(context, waveId, `${path}.enemyTypeId`, "must be a nonempty Enemy type ID");
      } else if (!enemies.has(entry["enemyTypeId"])) {
        report(
          context,
          waveId,
          `${path}.enemyTypeId`,
          `references unknown Enemy type "${entry["enemyTypeId"]}"`,
        );
      } else {
        usedEnemyIds.add(entry["enemyTypeId"]);
      }
    });
  });

  for (const enemyId of enemies.keys()) {
    if (!usedEnemyIds.has(enemyId)) {
      report(context, enemyId, `enemies.${enemyId}`, "must appear in at least one Wave entry");
    }
  }
  return waves;
}

function validateEconomy(
  context: ValidationContext,
  economyValue: unknown,
): Record<string, unknown> | undefined {
  if (!isRecord(economyValue)) {
    report(context, "economy", "economy", "must be an Economy definition object");
    return undefined;
  }
  requirePositiveInteger(
    context,
    "economy",
    "economy.startingCurrency",
    economyValue["startingCurrency"],
  );
  requirePositiveInteger(
    context,
    "economy",
    "economy.startingBaseHealth",
    economyValue["startingBaseHealth"],
  );
  return economyValue;
}

function levelUpgradeCost(
  tower: Record<string, unknown> | undefined,
  levelIndex: number,
): number | undefined {
  const levels = tower === undefined ? undefined : tower["levels"];
  const level: unknown = Array.isArray(levels) ? levels[levelIndex] : undefined;
  if (!isRecord(level) || !isPositiveInteger(level["upgradeCostFromPreviousLevel"])) {
    return undefined;
  }
  return level["upgradeCostFromPreviousLevel"];
}

function waveReward(
  wave: Record<string, unknown>,
  enemies: ReadonlyMap<string, Record<string, unknown>>,
): number | undefined {
  const entries = wave["entries"];
  if (!Array.isArray(entries)) {
    return undefined;
  }
  let reward = 0;
  for (const entry of entries) {
    if (!isRecord(entry) || !isNonemptyString(entry["enemyTypeId"])) {
      return undefined;
    }
    const enemy = enemies.get(entry["enemyTypeId"]);
    if (enemy === undefined || !isPositiveInteger(enemy["reward"])) {
      return undefined;
    }
    reward += enemy["reward"];
  }
  return reward;
}

function validateTowerLevelReachability(
  context: ValidationContext,
  startingCurrency: number,
  towers: ReadonlyMap<string, Record<string, unknown>>,
  enemies: ReadonlyMap<string, Record<string, unknown>>,
  waves: readonly Record<string, unknown>[],
): void {
  let maximumCurrency = startingCurrency;
  for (const wave of waves) {
    const reward = waveReward(wave, enemies);
    if (reward === undefined) {
      return;
    }
    maximumCurrency += reward;
  }

  for (const [towerId, tower] of towers) {
    if (!isPositiveInteger(tower["buildCost"]) || !Array.isArray(tower["levels"])) {
      continue;
    }

    let cumulativeCost = tower["buildCost"];
    for (let levelIndex = 0; levelIndex < tower["levels"].length; levelIndex += 1) {
      const level: unknown = tower["levels"][levelIndex];
      if (!isRecord(level)) {
        break;
      }
      if (levelIndex > 0) {
        const upgradeCost = level["upgradeCostFromPreviousLevel"];
        if (!isPositiveInteger(upgradeCost)) {
          break;
        }
        cumulativeCost += upgradeCost;
      }

      if (cumulativeCost > maximumCurrency) {
        const towerLevel = isPositiveInteger(level["level"]) ? level["level"] : levelIndex + 1;
        report(
          context,
          towerId,
          levelIndex === 0
            ? `towers.${towerId}.buildCost`
            : `towers.${towerId}.levels[${levelIndex}].upgradeCostFromPreviousLevel`,
          `Tower Level ${towerLevel} requires ${cumulativeCost} Currency cumulatively but maximum available Currency is ${maximumCurrency}`,
        );
      }
    }
  }
}

function validateAffordability(
  context: ValidationContext,
  economy: Record<string, unknown> | undefined,
  towers: ReadonlyMap<string, Record<string, unknown>>,
  enemies: ReadonlyMap<string, Record<string, unknown>>,
  waves: readonly Record<string, unknown>[],
): void {
  for (const canonicalTowerId of ["bolt", "cannon"] as const) {
    if (!towers.has(canonicalTowerId)) {
      report(
        context,
        canonicalTowerId,
        `towers.${canonicalTowerId}`,
        `must define canonical Tower type ID "${canonicalTowerId}" required by Reference Victory`,
      );
    }
  }

  if (economy === undefined || !isPositiveInteger(economy["startingCurrency"])) {
    return;
  }
  const startingCurrency = economy["startingCurrency"];
  for (const [towerId, tower] of towers) {
    if (isPositiveInteger(tower["buildCost"]) && tower["buildCost"] > startingCurrency) {
      report(
        context,
        towerId,
        `towers.${towerId}.buildCost`,
        `must be Affordable from the starting Currency of ${startingCurrency}`,
      );
    }
  }
  validateTowerLevelReachability(context, startingCurrency, towers, enemies, waves);

  const bolt = towers.get("bolt");
  const cannon = towers.get("cannon");
  const boltBuildCost = bolt?.["buildCost"];
  const cannonBuildCost = cannon?.["buildCost"];
  const boltLevel2Cost = levelUpgradeCost(bolt, 1);
  const cannonLevel2Cost = levelUpgradeCost(cannon, 1);
  const cannonLevel3Cost = levelUpgradeCost(cannon, 2);
  if (
    !isPositiveInteger(boltBuildCost) ||
    !isPositiveInteger(cannonBuildCost) ||
    boltLevel2Cost === undefined ||
    cannonLevel2Cost === undefined ||
    cannonLevel3Cost === undefined ||
    waves.length < 4
  ) {
    return;
  }

  const actionCosts = [
    boltBuildCost + cannonBuildCost,
    cannonLevel2Cost,
    boltBuildCost + boltLevel2Cost,
    cannonBuildCost + boltLevel2Cost,
    cannonLevel2Cost + boltBuildCost + cannonLevel3Cost,
  ];
  let availableCurrency = startingCurrency;
  for (let actionIndex = 0; actionIndex < actionCosts.length; actionIndex += 1) {
    const actionCost = actionCosts[actionIndex]!;
    if (availableCurrency < actionCost) {
      report(
        context,
        "economy",
        actionIndex === 0 ? "economy.startingCurrency" : `waves[${actionIndex - 1}].entries`,
        actionIndex === 0
          ? `Reference Victory preparation actions cost ${actionCost} Currency but only ${availableCurrency} is available`
          : `Reference Victory actions after Wave ${actionIndex} cost ${actionCost} Currency but only ${availableCurrency} is available`,
      );
      return;
    }
    availableCurrency -= actionCost;
    const wave = waves[actionIndex];
    if (wave === undefined) {
      return;
    }
    const reward = waveReward(wave, enemies);
    if (reward === undefined) {
      return;
    }
    availableCurrency += reward;
  }
}

export function validateContent(
  content: unknown,
  file = "src/content/gameContent.ts",
): readonly ContentValidationIssue[] {
  const context: ValidationContext = { file, issues: [] };
  if (!isRecord(content)) {
    report(context, "content", "$", "must be a Game Content object");
    return Object.freeze(context.issues);
  }

  if (content["tickRate"] !== 20) {
    report(context, "content", "tickRate", "must equal 20 ticks per second");
  }
  if (content["pathProgressUnitsPerPixel"] !== 20) {
    report(context, "content", "pathProgressUnitsPerPixel", "must equal 20");
  }

  validateMap(context, content["map"]);
  const towers = validateTowers(context, content["towers"]);
  const enemies = validateEnemies(context, content["enemies"]);
  const waves = validateWaves(context, content["waves"], enemies);
  const economy = validateEconomy(context, content["economy"]);
  validateAffordability(context, economy, towers, enemies, waves);

  return Object.freeze(context.issues);
}
