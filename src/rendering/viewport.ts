import type { LogicalPixel, Point } from "../content/schema.ts";

export interface ViewportInput {
  readonly logicalWidth: LogicalPixel;
  readonly logicalHeight: LogicalPixel;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly devicePixelRatio: number;
}

export interface Viewport {
  readonly logicalWidth: LogicalPixel;
  readonly logicalHeight: LogicalPixel;
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly devicePixelRatio: number;
  readonly scale: number;
  readonly offsetCssX: number;
  readonly offsetCssY: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
}

const requirePositive = (value: number, name: string): number => {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive finite number.`);
  }

  return value;
};

export const createViewport = (input: ViewportInput): Viewport => {
  const logicalWidth = requirePositive(input.logicalWidth, "logicalWidth");
  const logicalHeight = requirePositive(input.logicalHeight, "logicalHeight");
  const cssWidth = requirePositive(input.cssWidth, "cssWidth");
  const cssHeight = requirePositive(input.cssHeight, "cssHeight");
  const devicePixelRatio = requirePositive(input.devicePixelRatio, "devicePixelRatio");
  const scale = Math.min(cssWidth / logicalWidth, cssHeight / logicalHeight);
  const offsetCssX = (cssWidth - logicalWidth * scale) / 2;
  const offsetCssY = (cssHeight - logicalHeight * scale) / 2;

  return Object.freeze({
    logicalWidth,
    logicalHeight,
    cssWidth,
    cssHeight,
    devicePixelRatio,
    scale,
    offsetCssX,
    offsetCssY,
    canvasWidth: Math.round(cssWidth * devicePixelRatio),
    canvasHeight: Math.round(cssHeight * devicePixelRatio),
  });
};

export const logicalToCanvasPoint = (point: Point, viewport: Viewport): Point =>
  Object.freeze({
    xPixels: (viewport.offsetCssX + point.xPixels * viewport.scale) * viewport.devicePixelRatio,
    yPixels: (viewport.offsetCssY + point.yPixels * viewport.scale) * viewport.devicePixelRatio,
  });

export const canvasToLogicalPoint = (point: Point, viewport: Viewport): Point =>
  Object.freeze({
    xPixels:
      point.xPixels / viewport.devicePixelRatio / viewport.scale -
      viewport.offsetCssX / viewport.scale,
    yPixels:
      point.yPixels / viewport.devicePixelRatio / viewport.scale -
      viewport.offsetCssY / viewport.scale,
  });

export const logicalToCanvasLength = (length: number, viewport: Viewport): number =>
  length * viewport.scale * viewport.devicePixelRatio;
