import { describe, expect, it } from "vitest";

import { gameContent } from "../../src/content/gameContent.ts";
import { validateContent } from "../../src/content/validateContent.ts";

describe("content validation", () => {
  it("accepts the production content", () => {
    expect(validateContent(gameContent, "src/content/gameContent.ts")).toEqual([]);
  });

  it("reports the file, Map ID, and property path for an invalid Build Pad count", () => {
    const invalidContent = {
      ...gameContent,
      map: {
        ...gameContent.map,
        buildPads: gameContent.map.buildPads.slice(0, 7),
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "first-map",
      path: "map.buildPads",
      message: "must contain exactly 8 Build Pads; received 7",
    });
  });

  it("rejects a Wave entry that references an unknown Enemy type", () => {
    const firstWave = gameContent.waves[0]!;
    const invalidContent = {
      ...gameContent,
      waves: [
        {
          ...firstWave,
          entries: [{ spawnTick: 0, enemyTypeId: "unknown-enemy" }, ...firstWave.entries.slice(1)],
        },
        ...gameContent.waves.slice(1),
      ],
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "wave-1",
      path: "waves[0].entries[0].enemyTypeId",
      message: 'references unknown Enemy type "unknown-enemy"',
    });
  });

  it("rejects unreachable Tower Levels with a precise path", () => {
    const bolt = gameContent.towers["bolt"];
    const invalidContent = {
      ...gameContent,
      towers: {
        ...gameContent.towers,
        bolt: {
          ...bolt,
          levels: [bolt.levels[0]!, bolt.levels[2]!],
        },
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "bolt",
      path: "towers.bolt.levels",
      message: "must contain contiguous Tower Levels 1, 2, and 3 exactly once",
    });
  });

  it("rejects non-integer and decreasing Spawn ticks", () => {
    const firstWave = gameContent.waves[0]!;
    const fractionalTick = {
      ...gameContent,
      waves: [
        {
          ...firstWave,
          entries: [
            ...firstWave.entries.slice(0, 9),
            { ...firstWave.entries[9]!, spawnTick: 251.5 },
          ],
        },
        ...gameContent.waves.slice(1),
      ],
    };
    const decreasingTick = {
      ...gameContent,
      waves: [
        {
          ...firstWave,
          entries: [
            firstWave.entries[0]!,
            { ...firstWave.entries[1]!, spawnTick: 0 },
            { ...firstWave.entries[2]!, spawnTick: 0 },
            { ...firstWave.entries[3]!, spawnTick: -1 },
            ...firstWave.entries.slice(4),
          ],
        },
        ...gameContent.waves.slice(1),
      ],
    };

    expect(validateContent(fractionalTick, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "wave-1",
      path: "waves[0].entries[9].spawnTick",
      message: "must be a nonnegative integer",
    });
    expect(validateContent(decreasingTick, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "wave-1",
      path: "waves[0].entries[3].spawnTick",
      message: "must be sorted in nondecreasing content order",
    });
  });

  it("rejects a declared Path length that disagrees with its geometry", () => {
    const invalidContent = {
      ...gameContent,
      map: {
        ...gameContent.map,
        path: {
          ...gameContent.map.path,
          lengthPixels: 1659,
        },
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "first-map",
      path: "map.path.lengthPixels",
      message: "declares 1659 pixels but the Path geometry measures 1660 pixels",
    });
  });

  it("rejects content that makes the Reference Victory structurally unaffordable", () => {
    const invalidContent = {
      ...gameContent,
      economy: {
        ...gameContent.economy,
        startingCurrency: 219,
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "economy",
      path: "economy.startingCurrency",
      message: "Reference Victory preparation actions cost 220 Currency but only 219 is available",
    });
  });

  it("enforces the exact number of Tower types", () => {
    const invalidContent = {
      ...gameContent,
      towers: {
        bolt: gameContent.towers["bolt"],
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "towers",
      path: "towers",
      message: "must contain exactly 2 Tower types; received 1",
    });
  });

  it("rejects a zero-speed Enemy", () => {
    const invalidContent = {
      ...gameContent,
      enemies: {
        ...gameContent.enemies,
        runner: {
          ...gameContent.enemies["runner"],
          speedPixelsPerSecond: 0,
        },
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "runner",
      path: "enemies.runner.speedPixelsPerSecond",
      message: "must be a finite positive integer",
    });
  });

  it("requires every Enemy type to appear in the five Waves", () => {
    const invalidContent = {
      ...gameContent,
      waves: gameContent.waves.map((wave) => ({
        ...wave,
        entries: wave.entries.map((entry) =>
          entry.enemyTypeId === "armored" ? { ...entry, enemyTypeId: "grunt" } : entry,
        ),
      })),
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "armored",
      path: "enemies.armored",
      message: "must appear in at least one Wave entry",
    });
  });

  it("rejects duplicate stable Build Pad IDs", () => {
    const invalidContent = {
      ...gameContent,
      map: {
        ...gameContent.map,
        buildPads: [
          gameContent.map.buildPads[0]!,
          { ...gameContent.map.buildPads[1]!, id: "B1" },
          ...gameContent.map.buildPads.slice(2),
        ],
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "first-map",
      path: "map.buildPads[1].id",
      message: 'duplicates Build Pad ID "B1"',
    });
  });

  it("allows the Spawn off-board but rejects an off-board interior Path point", () => {
    const invalidContent = {
      ...gameContent,
      map: {
        ...gameContent.map,
        path: {
          ...gameContent.map.path,
          points: [
            gameContent.map.path.points[0]!,
            { xPixels: -1, yPixels: 300 },
            { xPixels: -1, yPixels: 120 },
            ...gameContent.map.path.points.slice(3),
          ],
        },
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "first-map",
      path: "map.path.points[1]",
      message: "must be inside the Map; only the Spawn point may be off-board",
    });
  });

  it("rejects missing canonical Tower references required by Reference Victory", () => {
    const invalidContent = {
      ...gameContent,
      towers: {
        rapid: {
          ...gameContent.towers.bolt,
          id: "rapid",
        },
        artillery: {
          ...gameContent.towers.cannon,
          id: "artillery",
        },
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toEqual(
      expect.arrayContaining([
        {
          file: "fixture-content.ts",
          contentId: "bolt",
          path: "towers.bolt",
          message: 'must define canonical Tower type ID "bolt" required by Reference Victory',
        },
        {
          file: "fixture-content.ts",
          contentId: "cannon",
          path: "towers.cannon",
          message: 'must define canonical Tower type ID "cannon" required by Reference Victory',
        },
      ]),
    );
  });

  it("rejects a Tower Level whose cumulative costs exceed maximum available Currency", () => {
    const bolt = gameContent.towers.bolt;
    const invalidContent = {
      ...gameContent,
      towers: {
        ...gameContent.towers,
        bolt: {
          ...bolt,
          levels: [
            bolt.levels[0]!,
            bolt.levels[1]!,
            {
              ...bolt.levels[2]!,
              upgradeCostFromPreviousLevel: 2000,
            },
          ],
        },
      },
    };

    expect(validateContent(invalidContent, "fixture-content.ts")).toContainEqual({
      file: "fixture-content.ts",
      contentId: "bolt",
      path: "towers.bolt.levels[2].upgradeCostFromPreviousLevel",
      message:
        "Tower Level 3 requires 2150 Currency cumulatively but maximum available Currency is 1443",
    });
  });
});
