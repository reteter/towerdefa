import type { BuildPadId, Point } from "../content/schema.ts";
import type { GameView } from "../simulation/public.ts";
import { isAttackEffectActive, type AttackEffect } from "./effects.ts";
import {
  createViewport,
  logicalToCanvasLength,
  logicalToCanvasPoint,
  type Viewport,
} from "./viewport.ts";

export interface CanvasContext2D {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  clearRect(x: number, y: number, width: number, height: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  strokeRect(x: number, y: number, width: number, height: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void;
  fill(): void;
  stroke(): void;
  fillText(text: string, x: number, y: number): void;
}

export interface CanvasSurface {
  width: number;
  height: number;
  getContext(type: "2d"): CanvasContext2D | null;
}

export interface RenderFrame {
  readonly game: GameView;
  readonly selectedBuildPadId: BuildPadId | null;
  readonly effects: readonly AttackEffect[];
}

export interface RendererSize {
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly devicePixelRatio: number;
}

/** T14 supplies measured CSS dimensions; this module owns backing-store/DPR sizing. */
export const createRendererSize = (
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
): RendererSize => Object.freeze({ cssWidth, cssHeight, devicePixelRatio });

const BACKGROUND_COLOR = "#173042";
const PATH_COLOR = "#d8c59a";
const PAD_COLOR = "#2f8e87";
const BOLT_COLOR = "#f7d75a";
const CANNON_COLOR = "#e9895b";
const ENEMY_COLOR = "#ee6b6b";
const HEALTH_COLOR = "#7ee787";
const OUTLINE_COLOR = "#10212d";

const transformed = (point: Point, viewport: Viewport): Point =>
  logicalToCanvasPoint(point, viewport);

export class CanvasRenderer {
  private viewport: Viewport | null = null;

  public constructor(
    private readonly surface: CanvasSurface,
    private readonly context: CanvasContext2D = requireContext(surface),
  ) {}

  public resize(size: RendererSize, game: GameView): Viewport {
    const viewport = createViewport({
      logicalWidth: game.map.widthPixels,
      logicalHeight: game.map.heightPixels,
      ...size,
    });
    this.surface.width = viewport.canvasWidth;
    this.surface.height = viewport.canvasHeight;
    this.viewport = viewport;

    return viewport;
  }

  public getViewport(): Viewport | null {
    return this.viewport;
  }

  public render(frame: RenderFrame, nowMilliseconds: number): void {
    const viewport = this.viewport;

    if (viewport === null) {
      throw new Error("CanvasRenderer must be resized before rendering.");
    }

    this.context.clearRect(0, 0, viewport.canvasWidth, viewport.canvasHeight);
    this.drawMap(frame.game, viewport);
    this.drawPath(frame.game, viewport);
    this.drawPathMarkers(frame.game, viewport);
    this.drawBuildPads(frame.game, frame.selectedBuildPadId, viewport);
    this.drawTowers(frame.game, viewport);
    this.drawEnemies(frame.game, viewport);
    this.drawAttackEffects(frame, nowMilliseconds, viewport);
    this.drawLegend(viewport);
  }

  private drawMap(game: GameView, viewport: Viewport): void {
    const topLeft = transformed({ xPixels: 0, yPixels: 0 }, viewport);
    this.context.fillStyle = BACKGROUND_COLOR;
    this.context.fillRect(
      topLeft.xPixels,
      topLeft.yPixels,
      logicalToCanvasLength(game.map.widthPixels, viewport),
      logicalToCanvasLength(game.map.heightPixels, viewport),
    );
  }

  private drawPath(game: GameView, viewport: Viewport): void {
    const points = game.map.path.points;
    const first = points[0];

    if (first === undefined) {
      return;
    }

    const start = transformed(first, viewport);
    this.context.beginPath();
    this.context.moveTo(start.xPixels, start.yPixels);
    for (const point of points.slice(1)) {
      const target = transformed(point, viewport);
      this.context.lineTo(target.xPixels, target.yPixels);
    }
    this.context.strokeStyle = PATH_COLOR;
    this.context.lineWidth = logicalToCanvasLength(game.map.pathCorridorWidthPixels, viewport);
    this.context.stroke();
    this.context.strokeStyle = OUTLINE_COLOR;
    this.context.lineWidth = logicalToCanvasLength(2, viewport);
    this.context.stroke();
  }

  private drawBuildPads(
    game: GameView,
    selectedBuildPadId: BuildPadId | null,
    viewport: Viewport,
  ): void {
    const radius = logicalToCanvasLength(18, viewport);
    for (const pad of game.buildPads) {
      const point = transformed(pad, viewport);
      this.context.beginPath();
      this.context.arc(point.xPixels, point.yPixels, radius, 0, Math.PI * 2);
      this.context.fillStyle = PAD_COLOR;
      this.context.fill();
      this.context.strokeStyle = pad.id === selectedBuildPadId ? "#ffffff" : OUTLINE_COLOR;
      this.context.lineWidth = logicalToCanvasLength(
        pad.id === selectedBuildPadId ? 4 : 2,
        viewport,
      );
      this.context.stroke();
      this.context.fillStyle = "#ffffff";
      this.context.font = `${logicalToCanvasLength(12, viewport)}px sans-serif`;
      this.context.textAlign = "center";
      this.context.textBaseline = "middle";
      this.context.fillText(pad.id, point.xPixels, point.yPixels);
    }
  }

  private drawPathMarkers(game: GameView, viewport: Viewport): void {
    const spawn = game.map.path.points[0];
    const base = game.map.path.points.at(-1);
    if (spawn === undefined || base === undefined) {
      return;
    }
    const spawnPoint = transformed(
      { xPixels: Math.max(10, spawn.xPixels), yPixels: spawn.yPixels },
      viewport,
    );
    const basePoint = transformed(base, viewport);
    const size = logicalToCanvasLength(14, viewport);
    this.context.fillStyle = "#ffffff";
    this.context.strokeStyle = OUTLINE_COLOR;
    this.context.lineWidth = logicalToCanvasLength(2, viewport);
    this.context.beginPath();
    this.context.moveTo(spawnPoint.xPixels, spawnPoint.yPixels - size);
    this.context.lineTo(spawnPoint.xPixels + size, spawnPoint.yPixels + size);
    this.context.lineTo(spawnPoint.xPixels - size, spawnPoint.yPixels + size);
    this.context.closePath();
    this.context.fill();
    this.context.stroke();
    this.context.strokeRect(basePoint.xPixels - size, basePoint.yPixels - size, size * 2, size * 2);
    this.context.fillStyle = "#ffffff";
    this.context.font = `${logicalToCanvasLength(12, viewport)}px sans-serif`;
    this.context.textAlign = "center";
    this.context.textBaseline = "bottom";
    this.context.fillText(
      "Spawn",
      spawnPoint.xPixels,
      spawnPoint.yPixels - size - logicalToCanvasLength(3, viewport),
    );
    this.context.fillText(
      "Base",
      basePoint.xPixels,
      basePoint.yPixels - size - logicalToCanvasLength(3, viewport),
    );
  }

  private drawTowers(game: GameView, viewport: Viewport): void {
    for (const tower of game.towers) {
      const pad = game.buildPads.find((candidate) => candidate.id === tower.padId);
      if (pad === undefined) {
        continue;
      }
      const point = transformed(pad, viewport);
      const size = logicalToCanvasLength(13, viewport);
      this.context.fillStyle = tower.towerTypeId === "bolt" ? BOLT_COLOR : CANNON_COLOR;
      this.context.strokeStyle = OUTLINE_COLOR;
      this.context.lineWidth = logicalToCanvasLength(2, viewport);
      if (tower.towerTypeId === "bolt") {
        this.context.beginPath();
        this.context.moveTo(point.xPixels, point.yPixels - size);
        this.context.lineTo(point.xPixels + size, point.yPixels + size);
        this.context.lineTo(point.xPixels - size, point.yPixels + size);
        this.context.closePath();
        this.context.fill();
        this.context.stroke();
      } else {
        this.context.fillRect(point.xPixels - size, point.yPixels - size, size * 2, size * 2);
        this.context.strokeRect(point.xPixels - size, point.yPixels - size, size * 2, size * 2);
      }
      this.context.fillStyle = "#ffffff";
      this.context.font = `${logicalToCanvasLength(10, viewport)}px sans-serif`;
      this.context.textAlign = "center";
      this.context.textBaseline = "middle";
      this.context.fillText(`L${tower.level}`, point.xPixels, point.yPixels);
    }
  }

  private drawEnemies(game: GameView, viewport: Viewport): void {
    for (const enemy of game.enemies) {
      const point = transformed(enemy.position, viewport);
      const size = logicalToCanvasLength(10, viewport);
      this.context.fillStyle = ENEMY_COLOR;
      this.context.strokeStyle = OUTLINE_COLOR;
      this.context.lineWidth = logicalToCanvasLength(2, viewport);
      this.context.beginPath();
      if (enemy.enemyTypeId === "grunt") {
        this.context.arc(point.xPixels, point.yPixels, size, 0, Math.PI * 2);
      } else if (enemy.enemyTypeId === "runner") {
        this.context.moveTo(point.xPixels, point.yPixels - size);
        this.context.lineTo(point.xPixels + size, point.yPixels);
        this.context.lineTo(point.xPixels, point.yPixels + size);
        this.context.lineTo(point.xPixels - size, point.yPixels);
        this.context.closePath();
      } else {
        this.context.fillRect(point.xPixels - size, point.yPixels - size, size * 2, size * 2);
        this.context.strokeRect(point.xPixels - size, point.yPixels - size, size * 2, size * 2);
      }
      if (enemy.enemyTypeId !== "armored") {
        this.context.fill();
        this.context.stroke();
      }
      this.drawHealthBar(point, enemy.health / enemy.maxHealth, viewport);
    }
  }

  private drawHealthBar(point: Point, ratio: number, viewport: Viewport): void {
    const width = logicalToCanvasLength(24, viewport);
    const height = logicalToCanvasLength(4, viewport);
    const x = point.xPixels - width / 2;
    const y = point.yPixels - logicalToCanvasLength(18, viewport);
    this.context.fillStyle = OUTLINE_COLOR;
    this.context.fillRect(x, y, width, height);
    this.context.fillStyle = HEALTH_COLOR;
    this.context.fillRect(x, y, width * Math.max(0, Math.min(1, ratio)), height);
  }

  private drawAttackEffects(frame: RenderFrame, nowMilliseconds: number, viewport: Viewport): void {
    for (const effect of frame.effects) {
      if (!isAttackEffectActive(effect, nowMilliseconds)) {
        continue;
      }
      const origin = transformed(effect.origin, viewport);
      const destination = transformed(effect.target, viewport);
      this.context.beginPath();
      this.context.moveTo(origin.xPixels, origin.yPixels);
      this.context.lineTo(destination.xPixels, destination.yPixels);
      this.context.strokeStyle = "#ffffff";
      this.context.lineWidth = logicalToCanvasLength(3, viewport);
      this.context.stroke();
    }
  }

  private drawLegend(viewport: Viewport): void {
    const origin = transformed({ xPixels: 20, yPixels: 20 }, viewport);
    this.context.fillStyle = "#ffffff";
    this.context.font = `${logicalToCanvasLength(13, viewport)}px sans-serif`;
    this.context.textAlign = "left";
    this.context.textBaseline = "top";
    this.context.fillText("Triangle: Spawn   Square: Base", origin.xPixels, origin.yPixels);
    this.context.fillText(
      "Circle: Grunt   Diamond: Runner   Square: Armored Enemy",
      origin.xPixels,
      origin.yPixels + logicalToCanvasLength(16, viewport),
    );
    this.context.fillText(
      "Triangle: Bolt Tower   Square: Cannon Tower",
      origin.xPixels,
      origin.yPixels + logicalToCanvasLength(32, viewport),
    );
  }
}

const requireContext = (surface: CanvasSurface): CanvasContext2D => {
  const context = surface.getContext("2d");
  if (context === null) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  return context;
};
