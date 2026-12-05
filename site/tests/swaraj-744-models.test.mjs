import test from "node:test";
import assert from "node:assert/strict";
import {otherSwaraj744Models} from "../src/lib/swaraj-744-models.ts";

const records = [
  ["50becf25-9554-4223-9b74-5709dddf3433", "744 FE", "swaraj-744-fe-50becf25"],
  ["87acdd36-4446-4f9a-b72c-f14276f7f4f1", "744 FE 4WD", "swaraj-744-fe-4wd-87acdd36"],
  ["c16bdd6d-be90-49d1-be80-43443be3743c", "744 XT", "swaraj-744-xt-c16bdd6d"],
].map(([tractor_id,model_name,slug]) => ({tractor_id,model_name,slug,brand_name:"Swaraj",market:"India",model_year:null,variant:null}));

test("each Swaraj 744 page links only to available and correctly identified siblings", () => {
  for (const current of records) {
    const others = records.filter(row => row !== current);
    assert.deepEqual(otherSwaraj744Models(current, records), others);
    assert.deepEqual(otherSwaraj744Models(current, [current]), []);
    for (const patch of [{market:"Other"},{model_name:"744"},{slug:"retired"},{variant:"Other"},{model_year:2020}]) {
      assert.deepEqual(otherSwaraj744Models(current, [current, {...others[0], ...patch}]), []);
      assert.deepEqual(otherSwaraj744Models({...current, ...patch}, records), []);
    }
  }
});
