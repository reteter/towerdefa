import type { GameContent } from "../../content/schema.ts";
import type { CommandRejectionReason, GameCommand, ScheduledCommand } from "../commands.ts";
import type { GameEvent } from "../events.ts";
import type { GameState } from "../types.ts";
import {
  applyBuildTower,
  applyUpgradeTower,
  type BuildTowerCommand,
  type UpgradeTowerCommand,
} from "./economy.ts";

export type EconomyCommand = BuildTowerCommand | UpgradeTowerCommand;

export interface CommandApplicationResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

const isEconomyCommand = (command: GameCommand): command is EconomyCommand =>
  command.type === "buildTower" || command.type === "upgradeTower";

const rejectScheduledCommand = (
  state: GameState,
  scheduledCommand: ScheduledCommand,
  reason: CommandRejectionReason,
): CommandApplicationResult => ({
  state,
  events: [
    {
      type: "commandRejected",
      tick: state.tick,
      sequence: scheduledCommand.sequence,
      command: scheduledCommand.command,
      reason,
    },
  ],
});

export const applyEconomyCommand = (
  state: GameState,
  scheduledCommand: ScheduledCommand,
  content: GameContent,
): CommandApplicationResult | null => {
  if (!isEconomyCommand(scheduledCommand.command)) {
    return null;
  }

  if (scheduledCommand.tick !== state.tick) {
    return rejectScheduledCommand(state, scheduledCommand, {
      type: "wrongTick",
      currentTick: state.tick,
      scheduledTick: scheduledCommand.tick,
    });
  }

  const result =
    scheduledCommand.command.type === "buildTower"
      ? applyBuildTower(state, scheduledCommand.command, content)
      : applyUpgradeTower(state, scheduledCommand.command, content);

  if (result.type === "rejected") {
    return rejectScheduledCommand(state, scheduledCommand, result.reason);
  }

  return {
    state: result.state,
    events: [result.event],
  };
};
