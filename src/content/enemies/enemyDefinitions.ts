import type { EnemyDefinition } from "../schema.ts";

export const enemyDefinitions = Object.freeze({
  grunt: Object.freeze({
    id: "grunt",
    name: "Grunt",
    maxHealth: 100,
    speedPixelsPerSecond: 48,
    reward: 10,
    leakDamage: 1,
    lightDamageArmor: 0,
  }),
  runner: Object.freeze({
    id: "runner",
    name: "Runner",
    maxHealth: 60,
    speedPixelsPerSecond: 78,
    reward: 8,
    leakDamage: 1,
    lightDamageArmor: 0,
  }),
  armored: Object.freeze({
    id: "armored",
    name: "Armored Enemy",
    maxHealth: 300,
    speedPixelsPerSecond: 30,
    reward: 25,
    leakDamage: 3,
    lightDamageArmor: 6,
  }),
} satisfies Readonly<Record<string, EnemyDefinition>>);
