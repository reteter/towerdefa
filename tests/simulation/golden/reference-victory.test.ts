import { describe, expect, it } from "vitest";

import { hashScenarioResult, runScenario } from "../harness.ts";
import { referenceVictory, referenceVictoryCommands } from "../fixtures/referenceVictory.ts";

describe("Reference Victory", () => {
  it("uses the approved command tape, waits every Intermission, and reaches Victory", () => {
    const result = runScenario(referenceVictory);
    const intermissions = result.eventLedger.filter(
      (event) => event.type === "intermissionStarted",
    );
    const waveStarts = result.eventLedger.filter((event) => event.type === "waveStarted");

    expect(result.status).toBe("victory");
    expect(result.finalState.baseHealth).toBeGreaterThanOrEqual(8);
    expect(result.stepsExecuted).toBeLessThanOrEqual(8_400);
    expect(result.commands.some((command) => command.command.type === "startNextWave")).toBe(false);
    expect(result.eventLedger.filter((event) => event.type === "commandRejected")).toEqual([]);
    expect(result.commands).toBe(referenceVictoryCommands);
    expect(intermissions).toHaveLength(4);
    expect(waveStarts).toHaveLength(5);
    expect(
      waveStarts.slice(1).map((event, index) => event.tick - intermissions[index]!.tick),
    ).toEqual([241, 241, 241, 241]);
    expect(
      result.commands.filter((command) => command.tick > 0).map((command) => command.tick),
    ).toEqual(
      intermissions
        .flatMap((event) => [event.tick + 1])
        .flatMap((tick, index) =>
          index === 0 ? [tick] : index === 1 || index === 2 ? [tick, tick] : [tick, tick, tick],
        ),
    );
    expect([
      result.terminalTick,
      result.finalState.tick,
      result.finalState.baseHealth,
      result.finalState.currency,
    ]).toEqual([2_969, 2_970, 20, 433]);
    expect(hashScenarioResult(result)).toBe(
      "af1fc9bd5617faa7475d76d54ba188e09303370e2cf54d5a09405249abaa5456",
    );
  });
});
