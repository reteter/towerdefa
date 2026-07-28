import type { LogicalPixel, PathDefinition, PathProgressUnit, Point } from "../content/schema.ts";

export interface FixedPoint {
  readonly xUnits: PathProgressUnit;
  readonly yUnits: PathProgressUnit;
}

interface FixedSegment {
  readonly start: FixedPoint;
  readonly deltaX: PathProgressUnit;
  readonly deltaY: PathProgressUnit;
  readonly lengthUnits: PathProgressUnit;
}

export const pointToFixedUnits = (point: Point, unitsPerPixel: number): FixedPoint => ({
  xUnits: point.xPixels * unitsPerPixel,
  yUnits: point.yPixels * unitsPerPixel,
});

const getFixedSegment = (
  startPoint: Point,
  endPoint: Point,
  unitsPerPixel: number,
): FixedSegment => {
  const start = pointToFixedUnits(startPoint, unitsPerPixel);
  const end = pointToFixedUnits(endPoint, unitsPerPixel);
  const deltaX = end.xUnits - start.xUnits;
  const deltaY = end.yUnits - start.yUnits;

  if (deltaX !== 0 && deltaY !== 0) {
    throw new Error("Path segments must be axis-aligned.");
  }

  return {
    start,
    deltaX,
    deltaY,
    lengthUnits: Math.abs(deltaX) + Math.abs(deltaY),
  };
};

const requirePathPoints = (path: PathDefinition): readonly [Point, Point, ...Point[]] => {
  if (path.points.length < 2) {
    throw new Error("A Path must contain at least two points.");
  }

  return path.points as readonly [Point, Point, ...Point[]];
};

export const getPathLengthUnits = (
  path: PathDefinition,
  unitsPerPixel: number,
): PathProgressUnit => {
  const points = requirePathPoints(path);
  let lengthUnits = 0;

  for (let index = 1; index < points.length; index += 1) {
    lengthUnits += getFixedSegment(points[index - 1]!, points[index]!, unitsPerPixel).lengthUnits;
  }

  return lengthUnits;
};

export const getPositionAtPathProgress = (
  path: PathDefinition,
  pathProgressUnits: PathProgressUnit,
  unitsPerPixel: number,
): FixedPoint => {
  const points = requirePathPoints(path);
  const totalLengthUnits = getPathLengthUnits(path, unitsPerPixel);
  let remainingUnits = Math.max(0, Math.min(pathProgressUnits, totalLengthUnits));

  for (let index = 1; index < points.length; index += 1) {
    const segment = getFixedSegment(points[index - 1]!, points[index]!, unitsPerPixel);

    if (remainingUnits <= segment.lengthUnits) {
      return {
        xUnits: segment.start.xUnits + Math.sign(segment.deltaX) * remainingUnits,
        yUnits: segment.start.yUnits + Math.sign(segment.deltaY) * remainingUnits,
      };
    }

    remainingUnits -= segment.lengthUnits;
  }

  return pointToFixedUnits(points[points.length - 1]!, unitsPerPixel);
};

export const fixedUnitsToPixels = (units: PathProgressUnit, unitsPerPixel: number): LogicalPixel =>
  units / unitsPerPixel;

export const getSquaredDistanceUnits = (left: FixedPoint, right: FixedPoint): number => {
  const deltaX = right.xUnits - left.xUnits;
  const deltaY = right.yUnits - left.yUnits;

  return deltaX * deltaX + deltaY * deltaY;
};

export const isWithinInclusiveDistance = (
  left: FixedPoint,
  right: FixedPoint,
  distancePixels: LogicalPixel,
  unitsPerPixel: number,
): boolean => {
  const distanceUnits = distancePixels * unitsPerPixel;

  return getSquaredDistanceUnits(left, right) <= distanceUnits * distanceUnits;
};
