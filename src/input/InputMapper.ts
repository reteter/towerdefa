import type { AppIntent } from "../app/ports.ts";
import type { BuildPadId, Point } from "../content/schema.ts";
import type { BuildPadView } from "../simulation/public.ts";
import { canvasToLogicalPoint, type Viewport } from "../rendering/viewport.ts";

export const BUILD_PAD_HIT_RADIUS_PIXELS = 24;

export const findBuildPadAtPoint = (
  buildPads: readonly BuildPadView[],
  point: Point,
  hitRadiusPixels = BUILD_PAD_HIT_RADIUS_PIXELS,
): BuildPadId | null => {
  const radiusSquared = hitRadiusPixels ** 2;
  const candidate = buildPads
    .filter((pad) => {
      const xDifference = point.xPixels - pad.xPixels;
      const yDifference = point.yPixels - pad.yPixels;

      return xDifference ** 2 + yDifference ** 2 <= radiusSquared;
    })
    .sort((left, right) => left.id.localeCompare(right.id))[0];

  return candidate?.id ?? null;
};

export const mapPointerToSelectionIntent = (
  canvasPoint: Point,
  viewport: Viewport,
  buildPads: readonly BuildPadView[],
): AppIntent | null => {
  const padId = findBuildPadAtPoint(buildPads, canvasToLogicalPoint(canvasPoint, viewport));

  return padId === null ? null : Object.freeze({ type: "selectBuildPad", padId });
};

export interface ClientBounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export const mapClientPointerToSelectionIntent = (
  clientPoint: Point,
  bounds: ClientBounds,
  viewport: Viewport,
  buildPads: readonly BuildPadView[],
): AppIntent | null => {
  if (bounds.width <= 0 || bounds.height <= 0) {
    return null;
  }

  return mapPointerToSelectionIntent(
    {
      xPixels: (clientPoint.xPixels - bounds.left) * (viewport.canvasWidth / bounds.width),
      yPixels: (clientPoint.yPixels - bounds.top) * (viewport.canvasHeight / bounds.height),
    },
    viewport,
    buildPads,
  );
};

const getAdjacentPadId = (
  buildPads: readonly BuildPadView[],
  selectedBuildPadId: BuildPadId | null,
  direction: -1 | 1,
): BuildPadId | null => {
  if (buildPads.length === 0) {
    return null;
  }

  const selectedIndex = buildPads.findIndex((pad) => pad.id === selectedBuildPadId);
  const nextIndex =
    selectedIndex === -1
      ? direction === 1
        ? 0
        : buildPads.length - 1
      : (selectedIndex + direction + buildPads.length) % buildPads.length;

  return buildPads[nextIndex]?.id ?? null;
};

export const mapBuildPadKeyboardToIntent = (
  key: string,
  buildPads: readonly BuildPadView[],
  selectedBuildPadId: BuildPadId | null,
): AppIntent | null => {
  let padId: BuildPadId | null;

  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      padId = getAdjacentPadId(buildPads, selectedBuildPadId, 1);
      break;
    case "ArrowLeft":
    case "ArrowUp":
      padId = getAdjacentPadId(buildPads, selectedBuildPadId, -1);
      break;
    case "Home":
      padId = buildPads[0]?.id ?? null;
      break;
    case "End":
      padId = buildPads.at(-1)?.id ?? null;
      break;
    default:
      return null;
  }

  return padId === null ? null : Object.freeze({ type: "selectBuildPad", padId });
};
