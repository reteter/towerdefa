import { describe, expect, it } from "vitest";

import { createGame, stepGame } from "../../src/simulation/public.ts";
import {
  buildEnemyState,
  buildGameContent,
  buildGameState,
  buildTowerState,
  FIXTURE_IDS,
} from "./fixtures/builders.ts";

describe("stepGame lifecycle integration", () => {
  it("starts Wave 1 and spawns its tick-zero entry after the command in the same tick", () => {
    const content = buildGameContent();
    const initialState = createGame(content);

    const result = stepGame(
      initialState,
      [
        {
          tick: 0,
          sequence: 1,
          command: { type: "startWave" },
        },
      ],
      content,
    );

    expect(result.events).toEqual([
      {
        type: "waveStarted",
        tick: 0,
        waveIndex: 0,
      },
      {
        type: "enemySpawned",
        tick: 0,
        enemyId: 1,
        enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
        waveIndex: 0,
        entryIndex: 0,
      },
    ]);
    expect(result.state).toMatchObject({
      tick: 1,
      status: "defense",
      nextEntityId: 2,
      currentWaveIndex: 0,
      wave: {
        elapsedTicks: 1,
        nextEntryIndex: 1,
        intermissionTicksRemaining: 0,
      },
      enemies: {
        1: {
          id: 1,
          enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
          health: 20,
          pathProgressUnits: 20,
        },
      },
    });
    expect(initialState).toEqual(createGame(content));
  });

  it("allows a tick-zero Spawn to become the Target of an attack in the same tick", () => {
    const content = buildGameContent();
    const initialState = createGame(content);

    const result = stepGame(
      initialState,
      [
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
      content,
    );

    expect(result.events).toEqual([
      {
        type: "towerBuilt",
        tick: 0,
        towerId: 1,
        padId: "B1",
        towerTypeId: "bolt",
        currencyAfter: 450,
      },
      {
        type: "waveStarted",
        tick: 0,
        waveIndex: 0,
      },
      {
        type: "enemySpawned",
        tick: 0,
        enemyId: 2,
        enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
        waveIndex: 0,
        entryIndex: 0,
      },
      {
        type: "towerAttacked",
        tick: 0,
        towerId: 1,
        targetEnemyId: 2,
        damageType: "light",
        victimEnemyIds: [2],
      },
      {
        type: "enemyDamaged",
        tick: 0,
        enemyId: 2,
        towerId: 1,
        damageType: "light",
        damageApplied: 10,
        healthAfter: 10,
      },
    ]);
    expect(result.state.enemies[2]).toMatchObject({
      id: 2,
      health: 10,
      pathProgressUnits: 20,
    });
  });

  it("sorts commands by sequence and keeps a rejected command atomic", () => {
    const content = buildGameContent();
    const initialState = createGame(content);
    const laterCommand = {
      tick: 0,
      sequence: 2,
      command: { type: "buildTower", padId: "B1", towerTypeId: "cannon" },
    } as const;

    const result = stepGame(
      initialState,
      [
        laterCommand,
        {
          tick: 0,
          sequence: 1,
          command: { type: "buildTower", padId: "B1", towerTypeId: "bolt" },
        },
      ],
      content,
    );

    expect(result.events).toEqual([
      {
        type: "towerBuilt",
        tick: 0,
        towerId: 1,
        padId: "B1",
        towerTypeId: "bolt",
        currencyAfter: 450,
      },
      {
        type: "commandRejected",
        tick: 0,
        sequence: 2,
        command: laterCommand.command,
        reason: {
          type: "buildPadOccupied",
          padId: "B1",
        },
      },
    ]);
    expect(result.state.currency).toBe(450);
    expect(result.state.nextEntityId).toBe(2);
    expect(result.state.towers).toEqual({
      1: {
        id: 1,
        padId: "B1",
        towerTypeId: "bolt",
        level: 1,
        nextAttackTick: 0,
      },
    });
  });

  it("preserves the Spawn, attack/Reward, movement, then Leak event trace", () => {
    const content = buildGameContent();
    const tower = buildTowerState(1, "B1");
    const destroyedBeforeMovement = buildEnemyState(2, {
      health: 10,
      pathProgressUnits: 1_980,
    });
    const leakingAfterMovement = buildEnemyState(3, {
      pathProgressUnits: 1_980,
    });
    const state = buildGameState(
      {
        status: "defense",
        baseHealth: 10,
        nextEntityId: 4,
        towers: { [tower.id]: tower },
        enemies: {
          [destroyedBeforeMovement.id]: destroyedBeforeMovement,
          [leakingAfterMovement.id]: leakingAfterMovement,
        },
      },
      content,
    );

    const result = stepGame(state, [], content);

    expect(result.events).toEqual([
      {
        type: "enemySpawned",
        tick: 0,
        enemyId: 4,
        enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
        waveIndex: 0,
        entryIndex: 0,
      },
      {
        type: "towerAttacked",
        tick: 0,
        towerId: 1,
        targetEnemyId: 2,
        damageType: "light",
        victimEnemyIds: [2],
      },
      {
        type: "enemyDamaged",
        tick: 0,
        enemyId: 2,
        towerId: 1,
        damageType: "light",
        damageApplied: 10,
        healthAfter: 0,
      },
      {
        type: "enemyDestroyed",
        tick: 0,
        enemyId: 2,
        towerId: 1,
        reward: 5,
        currencyAfter: 505,
      },
      {
        type: "enemyLeaked",
        tick: 0,
        enemyId: 3,
        leakDamage: 1,
        baseHealthAfter: 9,
      },
    ]);
    expect(result.state.enemies).toEqual({
      4: {
        id: 4,
        enemyTypeId: FIXTURE_IDS.enemyTypes.grunt,
        health: 20,
        pathProgressUnits: 20,
      },
    });
    expect(result.state.currency).toBe(505);
    expect(result.state.baseHealth).toBe(9);
  });

  it("starts a fresh 240-tick Intermission without decrementing it on the resolved tick", () => {
    const content = buildGameContent();
    const resolvedWave = buildGameState(
      {
        tick: 5,
        status: "defense",
        wave: {
          elapsedTicks: 9,
          nextEntryIndex: 1,
          intermissionTicksRemaining: 0,
        },
      },
      content,
    );

    const result = stepGame(resolvedWave, [], content);

    expect(result.events).toEqual([
      {
        type: "waveResolved",
        tick: 5,
        waveIndex: 0,
      },
      {
        type: "intermissionStarted",
        tick: 5,
        nextWaveIndex: 1,
        ticksRemaining: 240,
      },
    ]);
    expect(result.state).toMatchObject({
      tick: 6,
      status: "intermission",
      currentWaveIndex: 1,
      wave: {
        elapsedTicks: 0,
        nextEntryIndex: 0,
        intermissionTicksRemaining: 240,
      },
    });
  });

  it("skips Intermission but starts the next Wave only on the following tick", () => {
    const content = buildGameContent();
    const intermission = buildGameState(
      {
        tick: 10,
        status: "intermission",
        currentWaveIndex: 1,
        wave: {
          elapsedTicks: 0,
          nextEntryIndex: 0,
          intermissionTicksRemaining: 100,
        },
      },
      content,
    );

    const skipped = stepGame(
      intermission,
      [
        {
          tick: 10,
          sequence: 1,
          command: { type: "startNextWave" },
        },
      ],
      content,
    );

    expect(skipped.events).toEqual([
      {
        type: "intermissionSkipped",
        tick: 10,
        nextWaveIndex: 1,
      },
    ]);
    expect(skipped.state).toMatchObject({
      tick: 11,
      status: "intermission",
      wave: {
        elapsedTicks: 0,
        nextEntryIndex: 0,
        intermissionTicksRemaining: 0,
      },
    });

    const started = stepGame(skipped.state, [], content);

    expect(started.events).toEqual([
      {
        type: "waveStarted",
        tick: 11,
        waveIndex: 1,
      },
    ]);
    expect(started.state).toMatchObject({
      tick: 12,
      status: "defense",
      wave: {
        elapsedTicks: 0,
        nextEntryIndex: 0,
        intermissionTicksRemaining: 0,
      },
      enemies: {},
    });

    const spawned = stepGame(started.state, [], content);

    expect(spawned.events[0]).toEqual({
      type: "enemySpawned",
      tick: 12,
      enemyId: 1,
      enemyTypeId: FIXTURE_IDS.enemyTypes.runner,
      waveIndex: 1,
      entryIndex: 0,
    });
    expect(spawned.state.wave.elapsedTicks).toBe(1);
  });

  it("waits all 240 Intermission ticks before automatically starting the next Wave", () => {
    const content = buildGameContent();
    const resolvedWave = buildGameState(
      {
        status: "defense",
        wave: {
          elapsedTicks: 3,
          nextEntryIndex: 1,
          intermissionTicksRemaining: 0,
        },
      },
      content,
    );
    const freshIntermission = stepGame(resolvedWave, [], content);
    let waitingState = freshIntermission.state;
    const waitingEvents = [];

    for (
      let elapsedIntermissionTicks = 0;
      elapsedIntermissionTicks < 240;
      elapsedIntermissionTicks += 1
    ) {
      const result = stepGame(waitingState, [], content);
      waitingState = result.state;
      waitingEvents.push(...result.events);
    }

    expect(waitingEvents).toEqual([]);
    expect(waitingState).toMatchObject({
      tick: 241,
      status: "intermission",
      currentWaveIndex: 1,
      wave: {
        elapsedTicks: 0,
        nextEntryIndex: 0,
        intermissionTicksRemaining: 0,
      },
    });

    const started = stepGame(waitingState, [], content);

    expect(started.events).toEqual([
      {
        type: "waveStarted",
        tick: 241,
        waveIndex: 1,
      },
    ]);
    expect(started.state).toMatchObject({
      tick: 242,
      status: "defense",
      wave: {
        elapsedTicks: 0,
        nextEntryIndex: 0,
      },
      enemies: {},
    });
  });

  it("does not declare Victory while the final Wave still has an Active Enemy", () => {
    const content = buildGameContent();
    const activeEnemy = buildEnemyState(1);
    const finalWave = buildGameState(
      {
        status: "defense",
        currentWaveIndex: content.waves.length - 1,
        nextEntityId: 2,
        wave: {
          elapsedTicks: 10,
          nextEntryIndex: content.waves.at(-1)!.entries.length,
          intermissionTicksRemaining: 0,
        },
        enemies: {
          [activeEnemy.id]: activeEnemy,
        },
      },
      content,
    );

    const stillActive = stepGame(finalWave, [], content);

    expect(stillActive.events).toEqual([]);
    expect(stillActive.state.status).toBe("defense");

    const arrivingAtBase = {
      ...stillActive.state,
      enemies: {
        [activeEnemy.id]: {
          ...stillActive.state.enemies[activeEnemy.id]!,
          pathProgressUnits: 1_980,
        },
      },
    };
    const victory = stepGame(arrivingAtBase, [], content);

    expect(victory.events).toEqual([
      {
        type: "enemyLeaked",
        tick: 1,
        enemyId: 1,
        leakDamage: 1,
        baseHealthAfter: 9,
      },
      {
        type: "waveResolved",
        tick: 1,
        waveIndex: 4,
      },
      {
        type: "victory",
        tick: 1,
        baseHealth: 9,
      },
    ]);
    expect(victory.state).toMatchObject({
      tick: 2,
      status: "victory",
      baseHealth: 9,
      enemies: {},
    });
  });

  it("gives Defeat precedence over Resolved Wave and Victory on the same tick", () => {
    const content = buildGameContent();
    const leakingEnemy = buildEnemyState(1, {
      pathProgressUnits: 1_980,
    });
    const finalWave = buildGameState(
      {
        status: "defense",
        baseHealth: 1,
        currentWaveIndex: content.waves.length - 1,
        nextEntityId: 2,
        wave: {
          elapsedTicks: 4,
          nextEntryIndex: content.waves.at(-1)!.entries.length,
          intermissionTicksRemaining: 0,
        },
        enemies: {
          [leakingEnemy.id]: leakingEnemy,
        },
      },
      content,
    );

    const result = stepGame(finalWave, [], content);

    expect(result.events).toEqual([
      {
        type: "enemyLeaked",
        tick: 0,
        enemyId: 1,
        leakDamage: 1,
        baseHealthAfter: 0,
      },
      {
        type: "defeat",
        tick: 0,
      },
    ]);
    expect(result.state).toMatchObject({
      tick: 1,
      status: "defeat",
      baseHealth: 0,
      enemies: {},
    });
  });

  it.each([
    { status: "victory", baseHealth: 10 },
    { status: "defeat", baseHealth: 0 },
  ] as const)("keeps terminal $status input immutable without events", ({ status, baseHealth }) => {
    const content = buildGameContent();
    const terminalState = buildGameState(
      {
        status,
        baseHealth,
        currentWaveIndex: content.waves.length - 1,
        wave: {
          elapsedTicks: 12,
          nextEntryIndex: content.waves.at(-1)!.entries.length,
          intermissionTicksRemaining: 0,
        },
      },
      content,
    );

    const result = stepGame(
      terminalState,
      [
        {
          tick: terminalState.tick,
          sequence: 1,
          command: { type: "buildTower", padId: "B1", towerTypeId: "bolt" },
        },
      ],
      content,
    );

    expect(result).toEqual({
      state: terminalState,
      events: [],
    });
    expect(result.state).toBe(terminalState);
  });

  it("sorts by scheduled tick and explicitly rejects every wrong-tick command", () => {
    const content = buildGameContent();
    const state = buildGameState({ tick: 5 }, content);
    const futureStartWave = {
      tick: 6,
      sequence: 2,
      command: { type: "startWave" },
    } as const;
    const pastBuild = {
      tick: 4,
      sequence: 3,
      command: { type: "buildTower", padId: "B1", towerTypeId: "bolt" },
    } as const;

    const result = stepGame(state, [futureStartWave, pastBuild], content);

    expect(result.events).toEqual([
      {
        type: "commandRejected",
        tick: 5,
        sequence: 3,
        command: pastBuild.command,
        reason: {
          type: "wrongTick",
          currentTick: 5,
          scheduledTick: 4,
        },
      },
      {
        type: "commandRejected",
        tick: 5,
        sequence: 2,
        command: futureStartWave.command,
        reason: {
          type: "wrongTick",
          currentTick: 5,
          scheduledTick: 6,
        },
      },
    ]);
    expect(result.state).toMatchObject({
      tick: 6,
      status: "preparation",
      currency: 500,
      towers: {},
    });
  });

  it.each([
    {
      name: "Start Next Wave during Preparation",
      stateOverrides: {},
      command: { type: "startNextWave" } as const,
      status: "preparation" as const,
    },
    {
      name: "Start Wave during Defense",
      stateOverrides: {
        status: "defense" as const,
        nextEntityId: 2,
        wave: {
          elapsedTicks: 5,
          nextEntryIndex: 1,
          intermissionTicksRemaining: 0,
        },
        enemies: {
          1: buildEnemyState(1),
        },
      },
      command: { type: "startWave" } as const,
      status: "defense" as const,
    },
  ])("rejects $name without applying it", ({ stateOverrides, command, status }) => {
    const content = buildGameContent();
    const state = buildGameState(stateOverrides, content);

    const result = stepGame(
      state,
      [
        {
          tick: state.tick,
          sequence: 4,
          command,
        },
      ],
      content,
    );

    expect(result.events).toEqual([
      {
        type: "commandRejected",
        tick: state.tick,
        sequence: 4,
        command,
        reason: {
          type: "gameStatusDoesNotAllowCommand",
          status,
        },
      },
    ]);
  });
});
