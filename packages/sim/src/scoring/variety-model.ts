import { sum, type ScoreBreakdown, type ScoredTrick, type ScoreModel } from "./model.ts";

/** sum(b_i) times the number of distinct tricks. */
export class VarietyModel implements ScoreModel {
  readonly id = "variety";
  readonly label = "Variety multiplier";

  score(tricks: readonly ScoredTrick[]): ScoreBreakdown {
    const values = tricks.map((trick) => trick.value);
    const base = sum(values);
    const multiplier = new Set(tricks.map((trick) => trick.id)).size;
    return { tricks: base, multiplier, bonus: 0, total: base * multiplier };
  }
}
