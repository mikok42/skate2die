import { sum, type ScoreBreakdown, type ScoredTrick, type ScoreModel } from "./model.ts";

/** sum(b_i * 1.5^(i-1)), in the order the tricks were landed. */
export class ChainModel implements ScoreModel {
  readonly id = "chain";
  readonly label = "Escalating chain";

  score(tricks: readonly ScoredTrick[]): ScoreBreakdown {
    const total = tricks.reduce((summed, trick, index) => summed + trick.value * 1.5 ** index, 0);
    return { tricks: sum(tricks.map((trick) => trick.value)), multiplier: 1, bonus: 0, total };
  }
}
