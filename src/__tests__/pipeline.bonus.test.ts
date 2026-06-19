import { describe, it, expect } from "vitest";
import { generate, MAX_REVISIONS } from "../lib/pipeline";

describe("Bonus — review passes on the very last allowed attempt", () => {
  it("returns ok and records the correct attempt count", async () => {
    const res = await generate({
      behavior: "ok",
      advanceToNextStage: async () => {},
      reviewPasses: (attempt) => attempt === MAX_REVISIONS - 1,
    });
    expect(res.status).toBe("ok");
    expect(res.attempts).toBe(MAX_REVISIONS - 1);
  });
});

describe("Bonus — truncated stream combined with a revision needed", () => {
  it("recovers from the truncated stream then passes review on the second attempt", async () => {
    const res = await generate({
      behavior: "truncate-once",
      advanceToNextStage: async () => {},
      reviewPasses: (attempt) => attempt >= 1,
    });
    expect(res.status).toBe("ok");
    expect(res.attempts).toBe(1);
  });
});
