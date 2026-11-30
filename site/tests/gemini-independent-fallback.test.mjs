import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const source = readFileSync(new URL("../../supabase/functions/tractor-ai-research/index.ts", import.meta.url), "utf8");
const primary = source.match(/const GEMINI_MODEL = "[^"]+";/)?.[0];
const fallback = source.match(/const GEMINI_FALLBACK_MODEL = "[^"]+";/)?.[0];
const start = source.indexOf("async function callGeminiWithRetry(");
const end = source.indexOf("\nfunction isRetryableProviderError(", start);
assert.ok(primary && fallback && start >= 0 && end > start);

function harness(responses) {
  const calls = [];
  const context = {
    fetch: async (_url, options) => {
      calls.push(JSON.parse(options.body).model);
      const [status, body] = responses.shift() ?? [];
      assert.ok(status, "Unexpected provider request");
      return { status, ok: status >= 200 && status < 300, json: async () => body };
    },
    AbortSignal, setTimeout: (resolve) => resolve(), console: { warn() {} },
    GEMINI_API: "https://example.invalid", GEMINI_API_KEY: "test-only",
    GEMINI_START_TIMEOUT_MS: 30_000,
  };
  const code = [primary, fallback, source.slice(start, end), "callGeminiWithRetry({})"].join("\n");
  return { calls, result: vm.runInNewContext(stripTypeScriptTypes(code), context) };
}

test("two transient primary failures use a genuinely distinct Gemini fallback", async () => {
  const h = harness([[503, {}], [503, {}], [200, { id: "test-interaction" }]]);
  const result = await h.result;
  assert.deepEqual(h.calls, ["gemini-4-hydrogen", "gemini-4-hydrogen", "gemini-3.8-flash"]);
  assert.equal(result.model, "gemini-3.8-flash");
  assert.equal(result.attempts, 3);
});

test("daily quota does not trigger fallback or additional provider requests", async () => {
  const h = harness([[429, { error: { message: "Daily quota exceeded" } }]]);
  const result = await h.result;
  assert.deepEqual(h.calls, ["gemini-4-hydrogen"]);
  assert.equal(result.response.status, 429);
});
