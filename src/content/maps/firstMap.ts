import type { BuildPadDefinition, MapDefinition, Point } from "../schema.ts";

const pathPoints = Object.freeze([
  Object.freeze({ xPixels: -30, yPixels: 300 }),
  Object.freeze({ xPixels: 140, yPixels: 300 }),
  Object.freeze({ xPixels: 140, yPixels: 120 }),
  Object.freeze({ xPixels: 400, yPixels: 120 }),
  Object.freeze({ xPixels: 400, yPixels: 430 }),
  Object.freeze({ xPixels: 680, yPixels: 430 }),
  Object.freeze({ xPixels: 680, yPixels: 220 }),
  Object.freeze({ xPixels: 930, yPixels: 220 }),
] satisfies readonly Point[]);

const buildPads = Object.freeze([
  Object.freeze({ id: "B1", xPixels: 80, yPixels: 210 }),
  Object.freeze({ id: "B2", xPixels: 250, yPixels: 210 }),
  Object.freeze({ id: "B3", xPixels: 330, yPixels: 280 }),
  Object.freeze({ id: "B4", xPixels: 490, yPixels: 350 }),
  Object.freeze({ id: "B5", xPixels: 550, yPixels: 500 }),
  Object.freeze({ id: "B6", xPixels: 610, yPixels: 310 }),
  Object.freeze({ id: "B7", xPixels: 760, yPixels: 330 }),
  Object.freeze({ id: "B8", xPixels: 820, yPixels: 150 }),
] satisfies readonly BuildPadDefinition[]);

export const firstMap = Object.freeze({
  id: "first-map",
  widthPixels: 960,
  heightPixels: 540,
  pathCorridorWidthPixels: 44,
  path: Object.freeze({
    points: pathPoints,
    lengthPixels: 1660,
  }),
  buildPads,
} satisfies MapDefinition);
