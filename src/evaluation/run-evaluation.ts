
import { evaluationDataset } from "./dataset.js";
import { generateEmbedding } from "../services/embedding.service.js";
import { cosineSimilarity } from "../utils/similarity.js";
import type { ExpectedCacheDecision } from "./types.js";

const SIMILARITY_THRESHOLD = 0.90;

// Reuse embeddings for repeated prompts.
const embeddingCache = new Map<string, number[]>();

async function getEmbedding(prompt: string): Promise<number[]> {
  const cached = embeddingCache.get(prompt);

  if (cached) return cached;

  const embedding = await generateEmbedding(prompt);
  embeddingCache.set(prompt, embedding);

  return embedding;
}

interface Candidate {
  prompt: string;
  embedding: number[];
}

interface EvaluationResult {
  id: string;
  category: string;
  expected: ExpectedCacheDecision;
  predicted: ExpectedCacheDecision;
  nearestPrompt: string | null;
  similarity: number;
}

function calculateMetrics(results: EvaluationResult[]) {
  let truePositive = 0;
  let falsePositive = 0;
  let trueNegative = 0;
  let falseNegative = 0;

  for (const result of results) {
    if (result.expected === "hit" && result.predicted === "hit") {
      truePositive++;
    } else if (result.expected === "miss" && result.predicted === "hit") {
      falsePositive++;
    } else if (result.expected === "miss" && result.predicted === "miss") {
      trueNegative++;
    } else {
      falseNegative++;
    }
  }

  const divide = (a: number, b: number) =>
    b === 0 ? 0 : a / b;

  return {
    truePositive,
    falsePositive,
    trueNegative,
    falseNegative,
    accuracy: divide(truePositive + trueNegative, results.length),
    precision: divide(truePositive, truePositive + falsePositive),
    recall: divide(truePositive, truePositive + falseNegative),
    falsePositiveRate: divide(
      falsePositive,
      falsePositive + trueNegative
    )
  };
}

async function runEvaluation() {
  console.log("\nStarting Top-1 semantic cache evaluation...\n");
  console.log("Total test cases:", evaluationDataset.length);
  console.log("Similarity threshold:", SIMILARITY_THRESHOLD);

  // 1. Build unique reference candidate pool.
  const uniquePrompts = [
    ...new Set(
      evaluationDataset.map(testCase => testCase.referencePrompt)
    )
  ];

  console.log("Candidate pool size:", uniquePrompts.length);

  const candidatePool: Candidate[] = [];

  for (const prompt of uniquePrompts) {
    candidatePool.push({
      prompt,
      embedding: await getEmbedding(prompt)
    });
  }

  // 2. Retrieve nearest candidate for each incoming query.
  const results: EvaluationResult[] = [];

  for (const testCase of evaluationDataset) {
    console.log(`Evaluating ${testCase.id}...`);

    const queryEmbedding = await getEmbedding(
      testCase.incomingPrompt
    );

    const rankedCandidates = candidatePool
      .map(candidate => ({
        prompt: candidate.prompt,
        similarity: cosineSimilarity(
          queryEmbedding,
          candidate.embedding
        )
      }))
      .sort((a, b) => b.similarity - a.similarity);

    const nearestCandidate = rankedCandidates[0] ?? null;

    const similarity = nearestCandidate?.similarity ?? 0;

    const predicted: ExpectedCacheDecision =
      nearestCandidate &&
      similarity >= SIMILARITY_THRESHOLD
        ? "hit"
        : "miss";

    results.push({
      id: testCase.id,
      category: testCase.category,
      expected: testCase.expectedDecision,
      predicted,
      nearestPrompt: nearestCandidate?.prompt ?? null,
      similarity
    });
  }

  // 3. Display individual retrieval results.
  console.log("\n========== TOP-1 RETRIEVAL RESULTS ==========\n");

  console.table(
    results.map(result => ({
      id: result.id,
      category: result.category,
      similarity: result.similarity.toFixed(4),
      expected: result.expected,
      predicted: result.predicted,
      correct: result.expected === result.predicted
    }))
  );

  // 4. Calculate evaluation metrics.
  const metrics = calculateMetrics(results);

  console.log("\n========== FINAL EVALUATION METRICS ==========\n");

  console.table([{
    threshold: SIMILARITY_THRESHOLD,
    accuracy: (metrics.accuracy * 100).toFixed(2) + "%",
    precision: (metrics.precision * 100).toFixed(2) + "%",
    recall: (metrics.recall * 100).toFixed(2) + "%",
    falsePositiveRate:
      (metrics.falsePositiveRate * 100).toFixed(2) + "%",
    TP: metrics.truePositive,
    FP: metrics.falsePositive,
    TN: metrics.trueNegative,
    FN: metrics.falseNegative
  }]);

  // 5. Inspect false positives.
  console.log("\n========== FALSE POSITIVES ==========\n");

  console.table(
    results
      .filter(
        result =>
          result.expected === "miss" &&
          result.predicted === "hit"
      )
      .map(result => ({
        id: result.id,
        category: result.category,
        similarity: result.similarity.toFixed(4),
        nearestPrompt: result.nearestPrompt
      }))
  );

  // 6. Inspect false negatives.
  console.log("\n========== FALSE NEGATIVES ==========\n");

  console.table(
    results
      .filter(
        result =>
          result.expected === "hit" &&
          result.predicted === "miss"
      )
      .map(result => ({
        id: result.id,
        category: result.category,
        similarity: result.similarity.toFixed(4),
        nearestPrompt: result.nearestPrompt
      }))
  );

  console.log("\nUnique embeddings generated:", embeddingCache.size);
  console.log("Evaluation completed.");
}

runEvaluation().catch(error => {
  console.error("Evaluation failed:", error);
  process.exitCode = 1;
});
