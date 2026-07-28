import { enemyDefinitions } from "./enemies/enemyDefinitions.ts";
import { firstMap } from "./maps/firstMap.ts";
import type { GameContent } from "./schema.ts";
import { towerDefinitions } from "./towers/towerDefinitions.ts";
import { waveDefinitions } from "./waves/waveDefinitions.ts";

export const gameContent = Object.freeze({
  tickRate: 20,
  pathProgressUnitsPerPixel: 20,
  map: firstMap,
  towers: towerDefinitions,
  enemies: enemyDefinitions,
  waves: waveDefinitions,
  economy: Object.freeze({
    startingCurrency: 240,
    startingBaseHealth: 20,
  }),
} satisfies GameContent);
