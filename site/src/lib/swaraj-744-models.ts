import type {TractorRecord} from "./catalog.ts";

const models = new Map([
  ["50becf25-9554-4223-9b74-5709dddf3433", ["744 FE", "swaraj-744-fe-50becf25"]],
  ["87acdd36-4446-4f9a-b72c-f14276f7f4f1", ["744 FE 4WD", "swaraj-744-fe-4wd-87acdd36"]],
  ["c16bdd6d-be90-49d1-be80-43443be3743c", ["744 XT", "swaraj-744-xt-c16bdd6d"]],
]);

type Identity = Pick<TractorRecord, "tractor_id"|"slug"|"brand_name"|"model_name"|"market"|"variant"|"model_year">;

export function isSwaraj744Model(tractor: Identity) {
  const expected = models.get(tractor.tractor_id);
  return expected !== undefined && tractor.brand_name === "Swaraj" && tractor.market === "India"
    && tractor.model_year === null && tractor.variant === null
    && tractor.model_name === expected[0] && tractor.slug === expected[1];
}

export function otherSwaraj744Models(current: Identity, catalog: readonly TractorRecord[]) {
  if (!isSwaraj744Model(current)) return [];
  return catalog.filter(model => model.tractor_id !== current.tractor_id && isSwaraj744Model(model))
    .sort((a,b) => a.model_name.localeCompare(b.model_name, "en"));
}
