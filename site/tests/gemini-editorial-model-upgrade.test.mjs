import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const source = readFileSync(new URL("../../supabase/functions/tractor-editorial-translate/index.ts", import.meta.url), "utf8");
function harness(responses) {
  let handler;
  const calls = [];
  const context = {
    Deno: { env: { get: () => "test-only" }, serve: (fn) => { handler = fn; } },
    Response, AbortSignal, console: { log() {}, warn() {} },
    fetch: async (_url, options) => {
      calls.push(JSON.parse(options.body).model);
      const next = responses.shift();
      assert.ok(next, "Unexpected provider request");
      if (next instanceof Error) throw next;
      return new Response(JSON.stringify(next[1]), { status: next[0] });
    },
  };
  vm.runInNewContext(stripTypeScriptTypes(source), context);
  assert.equal(typeof handler, "function");
  return { calls, invoke: (secret = "test-only") => handler(new Request("https://example.invalid", {
    method: "POST",
    headers: { "x-queue-secret": secret, "content-type": "application/json" },
    body: JSON.stringify({ action: "start", target: "fr", records: [{ id: "test-01", english: { title: "Tractor PTO power" } }] }),
  })) };
}

test("editorial translation switches to the distinct stable fallback on a capacity error", async () => {
  const h = harness([[503, {}], [200, { id: "test-id", status: "in_progress" }]]);
  const response = await h.invoke();
  assert.equal(response.status, 200);
  assert.deepEqual(h.calls, ["gemini-4-hydrogen", "gemini-3.8-flash"]);
  assert.equal((await response.json()).model, "gemini-3.8-flash");
});

test("editorial translation never retries a rejected quota request through a different model", async () => {
  const h = harness([[429, { error: { message: "Daily quota exceeded" } }]]);
  const response = await h.invoke();
  assert.equal(response.status, 502);
  assert.deepEqual(h.calls, ["gemini-4-hydrogen"]);
});

test("editorial translation rejects unauthenticated calls before accessing the provider", async () => {
  const h = harness([]);
  assert.equal((await h.invoke("incorrect")).status, 401);
  assert.deepEqual(h.calls, []);
});

test("upstream errors and thrown exceptions cannot leak diagnostics to clients", async () => {
  const marker = "private-provider-internal-path";
  const rejected = harness([[400, { error: { message: marker } }]]);
  const rejectedResponse = await rejected.invoke();
  assert.equal(rejectedResponse.status, 502);
  assert.ok(!(await rejectedResponse.text()).includes(marker));
  const failed = harness([new Error(marker), new Error(marker)]);
  const failedResponse = await failed.invoke();
  assert.equal(failedResponse.status, 502);
  assert.ok(!(await failedResponse.text()).includes(marker));
});

test("Supabase changes trigger every mandatory owner TEST evidence workflow", () => {
  for (const file of ["site-health-safety.yml", "playwright-accessibility.yml", "tractorvs-sitemap-history.yml"]) {
    const yaml = readFileSync(new URL("../../.github/workflows/" + file, import.meta.url), "utf8");
    const pr = yaml.split("  pull_request:\n")[1];
    assert.ok(pr, file);
    const paths = pr.split(/\n  [a-z_]+:|\n[a-z_]+:/)[0];
    assert.ok(paths.includes('"supabase/**"'), file);
  }
});
