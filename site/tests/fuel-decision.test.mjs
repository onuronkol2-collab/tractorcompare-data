import assert from "node:assert/strict";
import test from "node:test";
import { estimate, validScenario } from "../src/lib/fuel-decision/client.mjs";

const original = {
  v: 1, unit: "da", currency: "TRY", area: 2000, years: 5,
  premium: 30000, diesel: 50, a: 5.7, b: 5.4, custom: false,
};
const massey = {
  ...original, v: 2, pair: "mf8s", ownA: false, ownB: false, a: 5.5,
};

test("existing shared links retain the T7 benchmark and area units", () => {
  assert.ok(validScenario(original));
  assert.equal(Math.round(estimate(original).crossing), 4000);
  assert.equal(estimate({ ...original, area: 4000 }).gap, 0);
});

test("only a field reading marked as reported can replace its benchmark", () => {
  const mixed = { ...massey, custom: true, ownA: true, a: 6, b: 40 };
  assert.equal(Math.round(estimate(massey).crossing), 12000);
  assert.equal(estimate(mixed).gap, 0);
  assert.equal(Math.round(estimate({ ...mixed, area: 3000 }).gap), -15000);
  assert.equal(estimate({ ...mixed, ownB: true, b: 6 }).crossing, null);
});

test("unknown model IDs and invalid measurements cannot restore a comparison", () => {
  assert.ok(validScenario(massey));
  for (const change of [{ pair: "missing" }, { unit: ["da"] }, { pair: {} }, { a: null }, { diesel: 0 }]) {
    assert.equal(validScenario({ ...massey, ...change }), false);
  }
});
