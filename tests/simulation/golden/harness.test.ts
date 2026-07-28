import { describe, expect, it } from "vitest";

import { buildGameContent } from "../fixtures/builders.ts";
import {
  canonicalizeScenarioResult,
  runScenario,
  type ScenarioDefinition,
} from "../harness.ts";

const createHarnessScenario = (): ScenarioDefinition => ({
  content: buildGameContent(),
  commands: [
    {
      tick: 0,
      sequence: 1,
      command: { type: "buildTower", padId: "B1", towerTypeId: "bolt" },
    },
    {
      tick: 0,
      sequence: 2,
      command: { type: "startWave" },
    },
  ],
  maximumTicks: 8,
  checkpointTicks: [1, 4, 8],
});

describe("deterministic simulation harness", () => {
  it("produces the same result one tick at a time and in batches", () => {
    const definition = createHarnessScenario();

    const oneTickAtATime = runScenario(definition);
    const batched = runScenario(definition, { batchSizes: [3, 2, 3] });

    expect(batched).toEqual(oneTickAtATime);
    expect(batched.finalState.tick).toBe(8);
    expect(batched.checkpoints.map(({ tick }) => tick)).toEqual([1, 4, 8]);
  });

  it("serializes repeated state and event output byte-identically", () => {
    const first = canonicalizeScenarioResult(runScenario(createHarnessScenario()));
    const second = canonicalizeScenarioResult(runScenario(createHarnessScenario()));

    expect(second).toBe(first);
    expect(JSON.parse(first)).toMatchObject({
      finalState: {
        tick: 8,
        status: "defense",
      },
    });
  });
});
