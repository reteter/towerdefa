import { createHash } from "node:crypto";

import {
  createGame,
  stepGame,
  type GameContent,
  type GameEvent,
  type GameState,
  type GameStatus,
  type ScheduledCommand,
} from "../../src/simulation/public.ts";

export interface ScenarioDefinition {
  readonly content: GameContent;
  readonly initialState?: GameState;
  readonly commands: readonly ScheduledCommand[];
  readonly maximumTicks: number;
  readonly checkpointTicks?: readonly number[];
}

export interface ScenarioCheckpoint {
  readonly tick: number;
  readonly state: GameState;
}

export interface ScenarioResult {
  readonly status: GameStatus;
  readonly terminalTick: number | null;
  readonly stepsExecuted: number;
  readonly commands: readonly ScheduledCommand[];
  readonly checkpoints: readonly ScenarioCheckpoint[];
  readonly economyLedger: readonly GameEvent[];
  readonly eventLedger: readonly GameEvent[];
  readonly finalState: GameState;
}

export interface ScenarioRunOptions {
  readonly batchSizes?: readonly number[];
}

const isTerminal = (status: GameStatus): boolean => status === "victory" || status === "defeat";

const isEconomyEvent = (event: GameEvent): boolean =>
  event.type === "commandRejected" ||
  event.type === "towerBuilt" ||
  event.type === "towerUpgraded" ||
  event.type === "enemyDestroyed" ||
  event.type === "enemyLeaked";

const assertPositiveInteger = (value: number, label: string): void => {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer.`);
  }
};

const assertDefinition = (definition: ScenarioDefinition): void => {
  assertPositiveInteger(definition.maximumTicks, "Scenario maximum tick count");

  for (let index = 1; index < definition.commands.length; index += 1) {
    const previous = definition.commands[index - 1]!;
    const current = definition.commands[index]!;

    if (
      current.tick < previous.tick ||
      (current.tick === previous.tick && current.sequence <= previous.sequence)
    ) {
      throw new Error(
        "Scenario commands must be ordered by tick and strictly increasing sequence.",
      );
    }
  }

  for (const checkpointTick of definition.checkpointTicks ?? []) {
    assertPositiveInteger(checkpointTick, "Scenario checkpoint tick");
  }
};

const commandsAtTick = (
  commands: readonly ScheduledCommand[],
  tick: number,
): readonly ScheduledCommand[] => commands.filter((command) => command.tick === tick);

const findTerminalTick = (events: readonly GameEvent[]): number | null => {
  const terminalEvent = events.find((event) => event.type === "victory" || event.type === "defeat");

  return terminalEvent?.tick ?? null;
};

export const runScenario = (
  definition: ScenarioDefinition,
  options: ScenarioRunOptions = {},
): ScenarioResult => {
  assertDefinition(definition);

  const requestedCheckpoints = new Set(definition.checkpointTicks ?? []);
  const checkpoints: ScenarioCheckpoint[] = [];
  const eventLedger: GameEvent[] = [];
  const batchSizes = options.batchSizes ?? [];
  let state = definition.initialState ?? createGame(definition.content);
  let stepsExecuted = 0;

  const advance = (requestedTicks: number): void => {
    assertPositiveInteger(requestedTicks, "Scenario batch size");

    const batchEnd = Math.min(definition.maximumTicks, stepsExecuted + requestedTicks);

    while (stepsExecuted < batchEnd && !isTerminal(state.status)) {
      const result = stepGame(
        state,
        commandsAtTick(definition.commands, state.tick),
        definition.content,
      );
      state = result.state;
      eventLedger.push(...result.events);
      stepsExecuted += 1;

      if (requestedCheckpoints.has(state.tick)) {
        checkpoints.push({ tick: state.tick, state });
      }
    }
  };

  for (const batchSize of batchSizes) {
    if (stepsExecuted >= definition.maximumTicks || isTerminal(state.status)) {
      break;
    }
    advance(batchSize);
  }

  while (stepsExecuted < definition.maximumTicks && !isTerminal(state.status)) {
    advance(1);
  }

  return {
    status: state.status,
    terminalTick: findTerminalTick(eventLedger),
    stepsExecuted,
    commands: definition.commands,
    checkpoints,
    economyLedger: eventLedger.filter(isEconomyEvent),
    eventLedger,
    finalState: state,
  };
};

const canonicalize = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalize(entry)]),
    );
  }

  return value;
};

export const canonicalizeScenarioResult = (result: ScenarioResult): string =>
  JSON.stringify(canonicalize(result));

export const hashScenarioResult = (result: ScenarioResult): string =>
  createHash("sha256").update(canonicalizeScenarioResult(result)).digest("hex");
