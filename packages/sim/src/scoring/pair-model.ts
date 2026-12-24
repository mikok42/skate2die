import { sum, type ScoreBreakdown, type ScoredTrick, type ScoreModel } from "./model.ts";

/** sum(b_i) plus sqrt(b_i * b_j) for every pair i < j. */
export class PairModel implements ScoreModel {
  readonly id = "pairs";
  readonly label = "Pair bonus";

  score(tricks: readonly ScoredTrick[]): ScoreBreakdown {
    const values = tricks.map((trick) => trick.value);
    let bonus = 0;
    for (let i = 0; i < values.length; i++) {
      for (let j = i + 1; j < values.length; j++) {
        bonus += Math.sqrt(values[i]! * values[j]!);
      }
    }
    const base = sum(values);
    return { tricks: base, multiplier: 1, bonus, total: base + bonus };
  }
}
