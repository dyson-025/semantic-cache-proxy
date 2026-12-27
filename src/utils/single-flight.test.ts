import { describe, it, expect, vi } from "vitest";
import { singleFlight } from "./single-flight.js";

describe("singleFlight", () => {
  it("should execute only once for concurrent identical requests", async () => {
    const task = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return "Hello from Groq";
    });

    const requests = Array.from({ length: 10 }, () =>
      singleFlight("same-request", task)
    );

    const results = await Promise.all(requests);

    expect(task).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(10);
    expect(results.every((result) => result === "Hello from Groq")).toBe(true);
  });

  it("should execute separately for different keys", async () => {
    const task = vi.fn(async () => "response");

    await Promise.all([
      singleFlight("request-1", task),
      singleFlight("request-2", task)
    ]);

    expect(task).toHaveBeenCalledTimes(2);
  });

  it("should remove failed requests so they can be retried", async () => {
    const task = vi.fn()
      .mockRejectedValueOnce(new Error("Temporary failure"))
      .mockResolvedValueOnce("success");

    await expect(singleFlight("retry-key", task)).rejects.toThrow(
      "Temporary failure"
    );

    const result = await singleFlight("retry-key", task);

    expect(result).toBe("success");
    expect(task).toHaveBeenCalledTimes(2);
  });
});
