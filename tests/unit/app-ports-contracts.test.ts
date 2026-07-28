import { describe, expect, expectTypeOf, it } from "vitest";

import {
  createApplicationActionCapabilities,
  type AppIntent,
  type ApplicationSnapshot,
  type GameApp,
  type PauseStatus,
} from "../../src/app/ports.ts";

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

  it.each([
    {
      status: "preparation" as const,
      pauseStatus: "active" as const,
      ordinaryEnabled: true,
      selectionReason: null,
      pauseEnabled: false,
      pauseReason: "Available during Defense or Intermission",
      resumeEnabled: false,
    },
    {
      status: "defense" as const,
      pauseStatus: "active" as const,
      ordinaryEnabled: true,
      selectionReason: null,
      pauseEnabled: true,
      pauseReason: null,
      resumeEnabled: false,
    },
    {
      status: "intermission" as const,
      pauseStatus: "paused" as const,
      ordinaryEnabled: false,
      selectionReason: "Unavailable during Pause",
      pauseEnabled: false,
      pauseReason: "Unavailable during Pause",
      resumeEnabled: true,
    },
    {
      status: "victory" as const,
      pauseStatus: "active" as const,
      ordinaryEnabled: false,
      selectionReason: "Unavailable after Victory",
      pauseEnabled: false,
      pauseReason: "Unavailable after Victory",
      resumeEnabled: false,
    },
    {
      status: "defeat" as const,
      pauseStatus: "active" as const,
      ordinaryEnabled: false,
      selectionReason: "Unavailable after Defeat",
      pauseEnabled: false,
      pauseReason: "Unavailable after Defeat",
      resumeEnabled: false,
    },
  ])(
    "composes canonical app capabilities for $status while $pauseStatus",
    ({
      status,
      pauseStatus,
      ordinaryEnabled,
      selectionReason,
      pauseEnabled,
      pauseReason,
      resumeEnabled,
    }) => {
      const capabilities = createApplicationActionCapabilities(status, pauseStatus);

      expect(capabilities.ordinaryIntent.enabled).toBe(ordinaryEnabled);
      expect(capabilities.selectBuildPad).toMatchObject({
        enabled: ordinaryEnabled,
        disabledReason: selectionReason,
      });
      expect(capabilities.pause).toMatchObject({
        enabled: pauseEnabled,
        disabledReason: pauseReason,
      });
      expect(capabilities.resume.enabled).toBe(resumeEnabled);
      expect(capabilities.restartGame).toMatchObject({
        enabled: true,
        unavailableCause: null,
        disabledReason: null,
      });
      expect(Object.isFrozen(capabilities)).toBe(true);
    },
  );
});
