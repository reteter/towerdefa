import type { GameContent, TowerDefinition, TowerLevelDefinition } from "../../content/schema.ts";
import type { EnemyDamagedEvent, EnemyDestroyedEvent, TowerAttackedEvent } from "../events.ts";
import { getPositionAtPathProgress, isWithinInclusiveDistance } from "../geometry.ts";
import type { EnemyId, EnemyState, GameState, TowerId, TowerState } from "../types.ts";
import { selectTarget } from "./targeting.ts";

export interface CombatResult {
  readonly state: GameState;
  readonly events: readonly CombatEvent[];
}

export type CombatEvent = TowerAttackedEvent | EnemyDamagedEvent | EnemyDestroyedEvent;

interface TowerStats {
  readonly definition: TowerDefinition;
  readonly level: TowerLevelDefinition;
}

const requireTowerStats = (tower: TowerState, content: GameContent): TowerStats => {
  const definition = content.towers[tower.towerTypeId];
  const level = definition?.levels.find(
    ({ level: candidateLevel }) => candidateLevel === tower.level,
  );

  if (definition === undefined || level === undefined) {
    throw new Error(
      `Tower ${tower.id} references unknown Tower type or level ${tower.towerTypeId}:${tower.level}.`,
    );
  }

  return { definition, level };
};

const getAttackVictims = (
  target: EnemyState,
  enemies: Readonly<Record<EnemyId, EnemyState>>,
  splashRadiusPixels: TowerLevelDefinition["splashRadiusPixels"],
  content: GameContent,
): readonly EnemyState[] => {
  if (splashRadiusPixels === null) {
    return [target];
  }

  const targetPosition = getPositionAtPathProgress(
    content.map.path,
    target.pathProgressUnits,
    content.pathProgressUnitsPerPixel,
  );

  return Object.values(enemies)
    .filter((enemy) => {
      const enemyPosition = getPositionAtPathProgress(
        content.map.path,
        enemy.pathProgressUnits,
        content.pathProgressUnitsPerPixel,
      );

      return isWithinInclusiveDistance(
        targetPosition,
        enemyPosition,
        splashRadiusPixels,
        content.pathProgressUnitsPerPixel,
      );
    })
    .sort((left, right) => left.id - right.id);
};

export const resolveTowerAttacks = (state: GameState, content: GameContent): CombatResult => {
  const towers: Record<TowerId, TowerState> = { ...state.towers };
  const enemies: Record<EnemyId, EnemyState> = { ...state.enemies };
  const events: CombatEvent[] = [];
  const draftState: GameState = { ...state, towers, enemies };
  let currency = state.currency;

  const orderedTowers = Object.values(towers).sort((left, right) => {
    return left.padId < right.padId ? -1 : 1;
  });

  for (const tower of orderedTowers) {
    if (state.tick < tower.nextAttackTick) {
      continue;
    }

    const stats = requireTowerStats(tower, content);
    const target = selectTarget(draftState, tower, content);

    if (target === null) {
      continue;
    }

    towers[tower.id] = {
      ...tower,
      nextAttackTick: state.tick + stats.level.attackIntervalTicks,
    };

    const victims = getAttackVictims(target, enemies, stats.level.splashRadiusPixels, content);
    events.push({
      type: "towerAttacked",
      tick: state.tick,
      towerId: tower.id,
      targetEnemyId: target.id,
      damageType: stats.definition.damageType,
      victimEnemyIds: victims.map(({ id }) => id),
    });

    for (const victim of victims) {
      const enemyDefinition = content.enemies[victim.enemyTypeId];

      if (enemyDefinition === undefined) {
        throw new Error(`Enemy ${victim.id} references unknown Enemy type ${victim.enemyTypeId}.`);
      }

      const resolvedDamage =
        stats.definition.damageType === "light"
          ? Math.max(1, stats.level.damage - enemyDefinition.lightDamageArmor)
          : stats.level.damage;
      const damageApplied = Math.min(victim.health, resolvedDamage);
      const healthAfter = victim.health - damageApplied;
      enemies[victim.id] = { ...victim, health: healthAfter };
      events.push({
        type: "enemyDamaged",
        tick: state.tick,
        enemyId: victim.id,
        towerId: tower.id,
        damageType: stats.definition.damageType,
        damageApplied,
        healthAfter,
      });

      if (healthAfter === 0) {
        delete enemies[victim.id];
        currency += enemyDefinition.reward;
        events.push({
          type: "enemyDestroyed",
          tick: state.tick,
          enemyId: victim.id,
          towerId: tower.id,
          reward: enemyDefinition.reward,
          currencyAfter: currency,
        });
      }
    }
  }

  if (events.length === 0) {
    return { state, events };
  }

  return {
    state: { ...draftState, currency, towers, enemies },
    events,
  };
};
