export type EvaluationCategory =
  | "exact"
  | "paraphrase"
  | "related_different"
  | "unrelated";

export type ExpectedCacheDecision = "hit" | "miss";

export interface CacheEvaluationCase {
  id: string;
  category: EvaluationCategory;
  referencePrompt: string;
  incomingPrompt: string;
  expectedDecision: ExpectedCacheDecision;
  reason: string;
}
