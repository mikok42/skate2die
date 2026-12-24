import { ChainModel } from "./chain-model.ts";
import type { ScoreModel, ScoreModelId } from "./model.ts";
import { PairModel } from "./pair-model.ts";
import { VarietyModel } from "./variety-model.ts";

const MODELS: readonly ScoreModel[] = [new VarietyModel(), new ChainModel(), new PairModel()];

export function scoreModel(id: ScoreModelId): ScoreModel {
  const model = MODELS.find((entry) => entry.id === id);
  if (!model) throw new Error(`unknown score model ${id}`);
  return model;
}

export function scoreModels(): readonly ScoreModel[] {
  return MODELS;
}

export type { ScoreBreakdown, ScoredTrick, ScoreModel, ScoreModelId } from "./model.ts";
