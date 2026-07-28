import type { GameContent } from "../content/schema.ts";
import type { ScheduledCommand } from "./commands.ts";
import type { GameEvent } from "./events.ts";
import type { StepResult } from "./public.ts";
import type { GameState } from "./types.ts";
import { assertGameStateInvariants, assertGameTransitionInvariants } from "./invariants.ts";
import { applyEconomyCommand } from "./systems/commands.ts";
import { resolveTowerAttacks } from "./systems/combat.ts";
import {
  applyLifecycleCommand,
  evaluateLifecycle,
  type LifecycleEvaluationResult,
} from "./systems/lifecycle.ts";
import { moveActiveEnemies, resolveLeaks } from "./systems/movement.ts";
import { spawnWaveEntries } from "./systems/waves.ts";

const advanceCounters = (state: GameState, lifecycle: LifecycleEvaluationResult): GameState => {
  let wave = state.wave;

  if (state.status === "defense" && !lifecycle.startedWaveAfterSpawnPhase) {
    wave = {
      ...wave,
      elapsedTicks: wave.elapsedTicks + 1,
    };
  } else if (state.status === "intermission" && !lifecycle.startedIntermission) {
    wave = {
      ...wave,
      intermissionTicksRemaining: Math.max(0, wave.intermissionTicksRemaining - 1),
    };
  }

  return {
    ...state,
    tick: state.tick + 1,
    wave,
  };
};

export const stepGame = (
  state: GameState,
  commands: readonly ScheduledCommand[],
  content: GameContent,
): StepResult => {
  assertGameStateInvariants(state, content);

  if (state.status === "victory" || state.status === "defeat") {
    return {
      state,
      events: [],
    };
  }

  let currentState = state;
  const events: GameEvent[] = [];
  let skippedIntermissionThisTick = false;
  const orderedCommands = [...commands].sort(
    (left, right) => left.tick - right.tick || left.sequence - right.sequence,
  );

  for (const command of orderedCommands) {
    const economyResult = applyEconomyCommand(currentState, command, content);

    if (economyResult !== null) {
      currentState = economyResult.state;
      events.push(...economyResult.events);
      continue;
    }

    const lifecycleCommandResult = applyLifecycleCommand(currentState, command);
    if (lifecycleCommandResult !== null) {
      currentState = lifecycleCommandResult.state;
      events.push(...lifecycleCommandResult.events);
      skippedIntermissionThisTick ||= lifecycleCommandResult.skippedIntermission;
    }
  }

  const spawned = spawnWaveEntries(currentState, content);
  currentState = spawned.state;
  events.push(...spawned.events);

  const combat = resolveTowerAttacks(currentState, content);
  currentState = combat.state;
  events.push(...combat.events);

  currentState = moveActiveEnemies(currentState, content);

  const leaks = resolveLeaks(currentState, content);
  currentState = leaks.state;
  events.push(...leaks.events);

  const lifecycle = evaluateLifecycle(currentState, content, skippedIntermissionThisTick);
  currentState = lifecycle.state;
  events.push(...lifecycle.events);

  const nextState = advanceCounters(currentState, lifecycle);
  assertGameStateInvariants(nextState, content);
  assertGameTransitionInvariants(state, nextState);

  return {
    state: nextState,
    events,
  };
};
