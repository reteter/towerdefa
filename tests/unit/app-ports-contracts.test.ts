import { describe, expect, expectTypeOf, it } from "vitest";

import type { AppIntent, ApplicationSnapshot, GameApp, PauseStatus } from "../../src/app/ports.ts";

const intentKinds = {
  selectBuildPad: true,
  buildTower: true,
  upgradeTower: true,
  startWave: true,
  startNextWave: true,
  pause: true,
  resume: true,
  restartGame: true,
} as const satisfies Readonly<Record<AppIntent["type"], true>>;

const pauseStatuses = {
  active: true,
  paused: true,
} as const satisfies Readonly<Record<PauseStatus, true>>;

const connectSnapshotConsumer = (
  app: GameApp,
  consume: (snapshot: ApplicationSnapshot) => void,
) => {
  consume(app.getSnapshot());

  return app.subscribe(consume);
};

const compileReadonlyGuard = (snapshot: ApplicationSnapshot) => {
  // @ts-expect-error Application consumers cannot mutate authoritative snapshots.
  snapshot.selectedBuildPadId = "B2";
};

describe("application public ports", () => {
  it("exposes the semantic intents needed by the complete core loop", () => {
    expect(Object.keys(intentKinds)).toHaveLength(8);
  });

  it("exposes snapshot, dispatch, and subscription through one facade", () => {
    expectTypeOf<GameApp["getSnapshot"]>().toBeFunction();
    expectTypeOf<GameApp["dispatch"]>().toBeFunction();
    expectTypeOf<GameApp["subscribe"]>().toBeFunction();
    expectTypeOf(connectSnapshotConsumer).toBeFunction();
    expectTypeOf(compileReadonlyGuard).toBeFunction();
  });

  it("represents Pause independently from the simulation Game Status", () => {
    // @ts-expect-error Game phases are not Pause statuses.
    const invalidPauseStatus: PauseStatus = "preparation";

    expect(Object.keys(pauseStatuses)).toEqual(["active", "paused"]);
    expect(invalidPauseStatus).toBe("preparation");
  });
});
