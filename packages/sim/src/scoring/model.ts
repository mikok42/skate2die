import type { TrickId } from "./trick.ts";

export type ScoreModelId = "variety" | "chain" | "pairs";

export type ScoredTrick = {
  id: TrickId;
  /** Base value after the repeat rule. */
  value: number;
};

export type ScoreBreakdown = {
  tricks: number;
  multiplier: number;
  bonus: number;
  total: number;
};

/** One way to turn the scored tricks of a combo into a pending total. */
export interface ScoreModel {
  readonly id: ScoreModelId;
  readonly label: string;
  score(tricks: readonly ScoredTrick[]): ScoreBreakdown;
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
