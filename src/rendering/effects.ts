import type { EnemyId, TowerId } from "../simulation/public.ts";

export interface AttackEffect {
  readonly towerId: TowerId;
  readonly targetEnemyId: EnemyId;
  readonly expiresAtMilliseconds: number;
}

export const isAttackEffectActive = (effect: AttackEffect, nowMilliseconds: number): boolean =>
  nowMilliseconds < effect.expiresAtMilliseconds;
