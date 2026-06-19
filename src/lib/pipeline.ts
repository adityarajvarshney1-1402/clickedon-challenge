import { extractJson } from "./extract-json";
import { mockStream, type MockBehavior, type MockState, type TransientError } from "./anthropic-mock";

export interface GenerateInput {
  /** Drives the mock streaming client (see anthropic-mock.ts). */
  behavior: MockBehavior;
  /** Hands the finished draft to the next pipeline stage. May reject. */
  advanceToNextStage: () => Promise<void>;
  /** Returns true once the draft passes review. Scripted by callers/tests. */
  reviewPasses: (attempt: number) => boolean;
}

export interface GenerateResult {
  status: "ok" | "error";
  attempts: number;
}

const MAX_REVISIONS = 3;
const MAX_STREAM_ATTEMPTS = 5;

export async function generate(input: GenerateInput): Promise<GenerateResult> {
  const state: MockState = { calls: 0 };

  // Bug 2 + Bug 3a fix: retry on truncated stream or transient 429
  let streamAttempt = 0;
  while (true) {
    streamAttempt += 1;
    try {
      const text = await mockStream(input.behavior, state);
      extractJson(text);
      break;
    } catch (err) {
      const isTransient =
        (err as TransientError).status === 429 ||
        (err instanceof Error && err.message === "No fenced JSON block found");
      if (!isTransient || streamAttempt >= MAX_STREAM_ATTEMPTS) {
        return { status: "error", attempts: streamAttempt };
      }
    }
  }

  // Bug 3b fix: bound revision loop, return error on exhaustion
  let attempt = 0;
  while (!input.reviewPasses(attempt)) {
    attempt += 1;
    if (attempt >= MAX_REVISIONS) {
      return { status: "error", attempts: attempt };
    }
  }

  // Bug 1 fix: await hand-off so rejections surface as errors
  try {
    await input.advanceToNextStage();
  } catch {
    return { status: "error", attempts: attempt };
  }

  return { status: "ok", attempts: attempt };
}

export { MAX_REVISIONS };
