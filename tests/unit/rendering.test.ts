import { describe, expect, it } from "vitest";

import { gameContent } from "../../src/content/gameContent.ts";
import { CanvasRenderer, type CanvasContext2D } from "../../src/rendering/CanvasRenderer.ts";
import { createAttackEffects, isAttackEffectActive } from "../../src/rendering/effects.ts";
import {
  canvasToLogicalPoint,
  createViewport,
  logicalToCanvasPoint,
} from "../../src/rendering/viewport.ts";
import type { GameView } from "../../src/simulation/public.ts";

class RecordingContext implements CanvasContext2D {
  public fillStyle = "";
  public strokeStyle = "";
  public lineWidth = 0;
  public font = "";
  public textAlign: CanvasTextAlign = "left";
  public textBaseline: CanvasTextBaseline = "alphabetic";
  public readonly calls: string[] = [];

  clearRect(): void {
    this.calls.push("clearRect");
  }
  fillRect(): void {
    this.calls.push("fillRect");
  }
  strokeRect(): void {
    this.calls.push("strokeRect");
  }
  beginPath(): void {
    this.calls.push("beginPath");
  }
  moveTo(): void {
    this.calls.push("moveTo");
  }
  lineTo(): void {
    this.calls.push("lineTo");
  }
  closePath(): void {
    this.calls.push("closePath");
  }
  arc(): void {
    this.calls.push("arc");
  }
  fill(): void {
    this.calls.push("fill");
  }
  stroke(): void {
    this.calls.push("stroke");
  }
  fillText(text: string): void {
    this.calls.push(`text:${text}`);
  }
}

const gameView: GameView = {
  tick: 0,
  status: "defense",
  currency: 240,
  baseHealth: 20,
  currentWaveIndex: 0,
  totalWaveCount: 5,
  pendingEnemyCount: 0,
  activeEnemyCount: 3,
  intermissionTicksRemaining: 0,
  map: gameContent.map,
  buildPads: [
    { id: "B1", xPixels: 80, yPixels: 210, towerId: 1, buildOptions: [] },
    { id: "B2", xPixels: 250, yPixels: 210, towerId: 2, buildOptions: [] },
  ],
  towers: [
    {
      id: 1,
      padId: "B1",
      towerTypeId: "bolt",
      name: "Bolt Tower",
      level: 1,
      damageType: "light",
      damage: 25,
      attackIntervalTicks: 7,
      rangePixels: 220,
      splashRadiusPixels: null,
      nextAttackTick: 0,
      upgrade: {
        upgradeCost: 70,
        affordable: true,
        maximumLevel: false,
        capability: { enabled: true, rejectionReason: null },
      },
    },
    {
      id: 2,
      padId: "B2",
      towerTypeId: "cannon",
      name: "Cannon Tower",
      level: 1,
      damageType: "heavy",
      damage: 60,
      attackIntervalTicks: 20,
      rangePixels: 200,
      splashRadiusPixels: 80,
      nextAttackTick: 0,
      upgrade: {
        upgradeCost: 100,
        affordable: true,
        maximumLevel: false,
        capability: { enabled: true, rejectionReason: null },
      },
    },
  ],
  enemies: [
    {
      id: 3,
      enemyTypeId: "grunt",
      name: "Grunt",
      health: 100,
      maxHealth: 100,
      pathProgressUnits: 0,
      position: { xPixels: 120, yPixels: 300 },
    },
    {
      id: 4,
      enemyTypeId: "runner",
      name: "Runner",
      health: 30,
      maxHealth: 60,
      pathProgressUnits: 0,
      position: { xPixels: 140, yPixels: 300 },
    },
    {
      id: 5,
      enemyTypeId: "armored",
      name: "Armored Enemy",
      health: 300,
      maxHealth: 300,
      pathProgressUnits: 0,
      position: { xPixels: 160, yPixels: 300 },
    },
  ],
  waveAction: null,
};

describe("viewport projection", () => {
  it("round-trips logical points while accounting for letterboxing and DPR", () => {
    const viewport = createViewport({
      logicalWidth: 960,
      logicalHeight: 540,
      cssWidth: 1280,
      cssHeight: 800,
      devicePixelRatio: 2,
    });

    expect(
      canvasToLogicalPoint(
        logicalToCanvasPoint({ xPixels: 480, yPixels: 270 }, viewport),
        viewport,
      ),
    ).toEqual({
      xPixels: 480,
      yPixels: 270,
    });
    expect(viewport.canvasWidth).toBe(2560);
    expect(viewport.canvasHeight).toBe(1600);
  });

  it("keeps logical geometry unchanged across resize and DPR changes", () => {
    const wide = createViewport({
      logicalWidth: 960,
      logicalHeight: 540,
      cssWidth: 1280,
      cssHeight: 720,
      devicePixelRatio: 1,
    });
    const dense = createViewport({
      logicalWidth: 960,
      logicalHeight: 540,
      cssWidth: 1600,
      cssHeight: 900,
      devicePixelRatio: 2,
    });

    expect(
      canvasToLogicalPoint(logicalToCanvasPoint({ xPixels: 80, yPixels: 210 }, wide), wide),
    ).toEqual({ xPixels: 80, yPixels: 210 });
    expect(
      canvasToLogicalPoint(logicalToCanvasPoint({ xPixels: 80, yPixels: 210 }, dense), dense),
    ).toEqual({ xPixels: 80, yPixels: 210 });
  });
});

describe("CanvasRenderer", () => {
  it("renders geometric map layers, labels, health, selection, and active attack effects", () => {
    const context = new RecordingContext();
    const surface = { width: 0, height: 0, getContext: () => context };
    const renderer = new CanvasRenderer(surface);
    renderer.resize({ cssWidth: 1280, cssHeight: 720, devicePixelRatio: 2 }, gameView);
    renderer.render(
      {
        game: gameView,
        selectedBuildPadId: "B1",
        effects: [
          {
            origin: { xPixels: 80, yPixels: 210 },
            target: { xPixels: 140, yPixels: 300 },
            expiresAtMilliseconds: 100,
          },
        ],
      },
      50,
    );

    expect(surface).toMatchObject({ width: 2560, height: 1440 });
    expect(context.calls).toContain("text:B1");
    expect(context.calls).toContain("text:L1");
    expect(context.calls).toContain("text:Spawn");
    expect(context.calls).toContain("text:Base");
    expect(context.calls).toContain("text:Triangle: Spawn   Square: Base");
    expect(context.calls).toContain("text:Circle: Grunt   Diamond: Runner   Square: Armored Enemy");
    expect(context.calls.filter((call) => call === "lineTo").length).toBeGreaterThan(8);
  });

  it("expires effects without changing the rendered game view", () => {
    expect(
      isAttackEffectActive(
        {
          origin: { xPixels: 80, yPixels: 210 },
          target: { xPixels: 140, yPixels: 300 },
          expiresAtMilliseconds: 100,
        },
        99,
      ),
    ).toBe(true);
    expect(
      isAttackEffectActive(
        {
          origin: { xPixels: 80, yPixels: 210 },
          target: { xPixels: 140, yPixels: 300 },
          expiresAtMilliseconds: 100,
        },
        100,
      ),
    ).toBe(false);
    expect(gameView.enemies[1]?.health).toBe(30);
  });

  it("captures a lethal attack endpoint from the previous view after its Enemy is destroyed", () => {
    const effects = createAttackEffects(
      [
        {
          type: "towerAttacked",
          tick: 1,
          towerId: 1,
          targetEnemyId: 4,
          damageType: "light",
          victimEnemyIds: [4],
        },
        { type: "enemyDestroyed", tick: 1, enemyId: 4, towerId: 1, reward: 8, currencyAfter: 248 },
      ],
      gameView,
      {
        ...gameView,
        activeEnemyCount: 2,
        enemies: gameView.enemies.filter((enemy) => enemy.id !== 4),
      },
      500,
    );

    expect(effects).toEqual([
      {
        origin: { xPixels: 80, yPixels: 210 },
        target: { xPixels: 140, yPixels: 300 },
        expiresAtMilliseconds: 620,
      },
    ]);
  });

  it("projects a same-tick spawned and destroyed Target from the authoritative Path spawn", () => {
    const withoutTarget = {
      ...gameView,
      activeEnemyCount: 0,
      enemies: [],
    } satisfies GameView;
    const effects = createAttackEffects(
      [
        {
          type: "enemySpawned",
          tick: 7,
          enemyId: 99,
          enemyTypeId: "grunt",
          waveIndex: 0,
          entryIndex: 0,
        },
        {
          type: "towerAttacked",
          tick: 7,
          towerId: 1,
          targetEnemyId: 99,
          damageType: "light",
          victimEnemyIds: [99],
        },
        {
          type: "enemyDestroyed",
          tick: 7,
          enemyId: 99,
          towerId: 1,
          reward: 10,
          currencyAfter: 250,
        },
      ],
      withoutTarget,
      withoutTarget,
      1_000,
    );

    expect(effects).toEqual([
      {
        origin: { xPixels: 80, yPixels: 210 },
        target: gameContent.map.path.points[0],
        expiresAtMilliseconds: 1_120,
      },
    ]);
  });
});
