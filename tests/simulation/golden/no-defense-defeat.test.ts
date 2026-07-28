import { describe, expect, it } from "vitest";

import { gameContent } from "../../../src/content/gameContent.ts";
import { hashScenarioResult, runScenario, type ScenarioDefinition } from "../harness.ts";

const noDefenseDefeat: ScenarioDefinition = {
  content: gameContent,
  commands: [
    {
      tick: 0,
      sequence: 1,
      command: { type: "startWave" },
    },
  ],
  maximumTicks: 4_000,
};

describe("No-Defense Defeat", () => {
  it("reaches Defeat no later than Wave 2 using production content", () => {
    const result = runScenario(noDefenseDefeat);
    const leakedEnemies = result.eventLedger.filter((event) => event.type === "enemyLeaked");

    expect(result.status).toBe("defeat");
    expect(result.finalState.currentWaveIndex).toBeLessThanOrEqual(1);
    expect(result.finalState.baseHealth).toBe(0);
    expect(result.finalState.towers).toEqual({});
    expect(result.eventLedger.some((event) => event.type === "enemyDestroyed")).toBe(false);
    expect(result.terminalTick).toBe(1_745);
    expect(result.finalState.tick).toBe(1_746);
    expect(result.finalState.currentWaveIndex).toBe(1);
    expect(result.finalState.currency).toBe(240);
    expect(leakedEnemies).toHaveLength(20);
    expect(
      leakedEnemies.reduce(
        (total, event) => total + (event.type === "enemyLeaked" ? event.leakDamage : 0),
        0,
      ),
    ).toBe(20);
    expect(hashScenarioResult(result)).toBe(
      "27dd419fe9cdfba759651ecc2f61ef02082ed64c98d62820cc8346cb3acd6feb",
    );
    expect(hashScenarioResult(runScenario(noDefenseDefeat))).toBe(hashScenarioResult(result));
  });
});
