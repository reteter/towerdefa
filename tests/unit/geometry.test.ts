import { describe, expect, it } from "vitest";

import type { PathDefinition } from "../../src/content/schema.ts";
import {
  fixedUnitsToPixels,
  getPathLengthUnits,
  getPositionAtPathProgress,
  getSquaredDistanceUnits,
  isWithinInclusiveDistance,
  pointToFixedUnits,
} from "../../src/simulation/geometry.ts";

const unitsPerPixel = 20;

const path: PathDefinition = {
  points: [
    { xPixels: 0, yPixels: 0 },
    { xPixels: 3, yPixels: 0 },
    { xPixels: 3, yPixels: 4 },
  ],
  lengthPixels: 7,
};

describe("Path Progress geometry", () => {
  it("measures an axis-aligned polyline in fixed-point units", () => {
    expect(getPathLengthUnits(path, unitsPerPixel)).toBe(140);
  });

  it.each([
    { progressUnits: 0, expected: { xUnits: 0, yUnits: 0 } },
    { progressUnits: 40, expected: { xUnits: 40, yUnits: 0 } },
    { progressUnits: 60, expected: { xUnits: 60, yUnits: 0 } },
    { progressUnits: 80, expected: { xUnits: 60, yUnits: 20 } },
    { progressUnits: 140, expected: { xUnits: 60, yUnits: 80 } },
  ])("projects $progressUnits units onto the Path", ({ progressUnits, expected }) => {
    expect(getPositionAtPathProgress(path, progressUnits, unitsPerPixel)).toEqual(expected);
  });

  it("clamps progress before the spawn and beyond the base", () => {
    expect(getPositionAtPathProgress(path, -1, unitsPerPixel)).toEqual({
      xUnits: 0,
      yUnits: 0,
    });
    expect(getPositionAtPathProgress(path, 141, unitsPerPixel)).toEqual({
      xUnits: 60,
      yUnits: 80,
    });
  });

  it("preserves integer fixed-point positions on leftward and upward segments", () => {
    const reversePath: PathDefinition = {
      points: [
        { xPixels: 3, yPixels: 4 },
        { xPixels: 3, yPixels: 0 },
        { xPixels: 0, yPixels: 0 },
      ],
      lengthPixels: 7,
    };

    expect(getPositionAtPathProgress(reversePath, 40, unitsPerPixel)).toEqual({
      xUnits: 60,
      yUnits: 40,
    });
    expect(getPositionAtPathProgress(reversePath, 100, unitsPerPixel)).toEqual({
      xUnits: 40,
      yUnits: 0,
    });
  });

  it("rejects incomplete or diagonal Path geometry", () => {
    expect(() => getPathLengthUnits({ points: [], lengthPixels: 0 }, unitsPerPixel)).toThrow(
      "A Path must contain at least two points.",
    );
    expect(() =>
      getPathLengthUnits(
        {
          points: [
            { xPixels: 0, yPixels: 0 },
            { xPixels: 1, yPixels: 1 },
          ],
          lengthPixels: 1,
        },
        unitsPerPixel,
      ),
    ).toThrow("Path segments must be axis-aligned.");
  });
});

describe("integer distance geometry", () => {
  const origin = { xUnits: 0, yUnits: 0 };
  const pointOnFivePixelRadius = { xUnits: 60, yUnits: 80 };

  it("computes squared center distance without square roots", () => {
    expect(pointToFixedUnits({ xPixels: 3, yPixels: 4 }, unitsPerPixel)).toEqual(
      pointOnFivePixelRadius,
    );
    expect(getSquaredDistanceUnits(origin, pointOnFivePixelRadius)).toBe(10_000);
    expect(fixedUnitsToPixels(pointOnFivePixelRadius.yUnits, unitsPerPixel)).toBe(4);
  });

  it("includes the exact Range or Splash Radius boundary", () => {
    expect(isWithinInclusiveDistance(origin, pointOnFivePixelRadius, 5, unitsPerPixel)).toBe(true);
    expect(isWithinInclusiveDistance(origin, pointOnFivePixelRadius, 4, unitsPerPixel)).toBe(false);
  });
});
