import { describe, it, expect } from "vitest";
import { evaluationDataset } from "./dataset.js";

describe("Cache evaluation dataset", () => {
  it("should contain exactly 50 test cases", () => {
    expect(evaluationDataset).toHaveLength(50);
  });

  it("should contain unique test case IDs", () => {
    const ids = evaluationDataset.map(testCase => testCase.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("should contain all four categories", () => {
    const categories = new Set(
      evaluationDataset.map(testCase => testCase.category)
    );

    expect(categories).toEqual(
      new Set([
        "exact",
        "paraphrase",
        "related_different",
        "unrelated"
      ])
    );
  });

  
it("should have the expected category distribution", () => {
  const counts = evaluationDataset.reduce(
    (acc, testCase) => {
      acc[testCase.category] =
        (acc[testCase.category] ?? 0) + 1;

      return acc;
    },
    {
      exact: 0,
      paraphrase: 0,
      related_different: 0,
      unrelated: 0
    }
  );

  expect(counts.exact).toBe(10);
  expect(counts.paraphrase).toBe(15);
  expect(counts.related_different).toBe(15);
  expect(counts.unrelated).toBe(10);
});


  it("should have valid prompts and reasons", () => {
    for (const testCase of evaluationDataset) {
      expect(testCase.referencePrompt.trim().length).toBeGreaterThan(0);
      expect(testCase.incomingPrompt.trim().length).toBeGreaterThan(0);
      expect(testCase.reason.trim().length).toBeGreaterThan(0);
    }
  });

  it("should have correct expected decisions for each category", () => {
  const paraphraseMisses = new Set([
    "PAR-008",
    "PAR-011",
    "PAR-013"
  ]);

  for (const testCase of evaluationDataset) {
    if (testCase.category === "exact") {
      expect(testCase.expectedDecision).toBe("hit");
    } else if (testCase.category === "paraphrase") {
      const expected = paraphraseMisses.has(testCase.id)
        ? "miss"
        : "hit";

      expect(testCase.expectedDecision).toBe(expected);
    } else {
      expect(testCase.expectedDecision).toBe("miss");
    }
  }
});

  it("should have identical prompts for exact-match cases", () => {
    const exactCases = evaluationDataset.filter(
      testCase => testCase.category === "exact"
    );

    for (const testCase of exactCases) {
      expect(testCase.referencePrompt).toBe(testCase.incomingPrompt);
    }
  });
});
