import type { ScheduledCommand } from "../../../src/simulation/public.ts";
import type { ScenarioDefinition } from "../harness.ts";
import { gameContent } from "../../../src/content/gameContent.ts";

export const referenceVictoryCommands: readonly ScheduledCommand[] = [
  { tick: 0, sequence: 1, command: { type: "buildTower", padId: "B2", towerTypeId: "bolt" } },
  { tick: 0, sequence: 2, command: { type: "buildTower", padId: "B3", towerTypeId: "cannon" } },
  { tick: 0, sequence: 3, command: { type: "startWave" } },
  { tick: 308, sequence: 4, command: { type: "upgradeTower", towerId: 2 } },
  { tick: 795, sequence: 5, command: { type: "buildTower", padId: "B4", towerTypeId: "bolt" } },
  { tick: 795, sequence: 6, command: { type: "upgradeTower", towerId: 1 } },
  { tick: 1_531, sequence: 7, command: { type: "buildTower", padId: "B6", towerTypeId: "cannon" } },
  { tick: 1_531, sequence: 8, command: { type: "upgradeTower", towerId: 29 } },
  { tick: 2_247, sequence: 9, command: { type: "upgradeTower", towerId: 47 } },
  { tick: 2_247, sequence: 10, command: { type: "buildTower", padId: "B7", towerTypeId: "bolt" } },
  { tick: 2_247, sequence: 11, command: { type: "upgradeTower", towerId: 2 } },
];

export const referenceVictory: ScenarioDefinition = {
  content: gameContent,
  commands: referenceVictoryCommands,
  maximumTicks: 8_400,
};
