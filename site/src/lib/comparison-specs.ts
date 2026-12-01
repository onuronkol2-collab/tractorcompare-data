import { comparisonKey, officialManufacturerSourceUrl, reviewedIndependentSourceUrl, specLabel, verificationNotice, type TractorRecord } from "./catalog.ts";
import type { Locale } from "./locales.ts";
import {modelSourceDiscrepancies,isUnresolvedComparisonSpec} from "./manufacturer-conflicts.mjs";

export function comparisonSpecs(tractor: TractorRecord, lang: Locale) {
  const rows = tractor.specifications.filter(spec => !isUnresolvedComparisonSpec(tractor,spec)).map(spec => {
    const official = officialManufacturerSourceUrl(spec, tractor.brand_name);
    const independent = official ? null : reviewedIndependentSourceUrl(spec);
    return {
      key: comparisonKey(spec), label: specLabel(spec, lang),
      value: spec.spec_value, unit: spec.unit, context: spec.measurement_standard,
      rpm: spec.rated_rpm, source: official || independent, independent: Boolean(independent),
      notice: verificationNotice(spec, lang),
    };
  });
  // Surface unresolved OEM discrepancies even when disputed numbers are hidden.
  const unresolved=modelSourceDiscrepancies(tractor,lang);
  if(rows.length && unresolved.length){
    rows[0].notice=[rows[0].notice,...unresolved.map(item=>item.message)]
      .filter(Boolean).join(" ");
  }
  // Collapse only identical presentation records. A missing condition is
  // NOT equivalent to a recorded condition, even when source and value match.
  // Retain warnings and distinct source documents; linear pass in input order.
  const seen=new Set<string>();
  return rows.filter(row=>{
    const identity=JSON.stringify([row.key,row.value,row.unit,row.context,row.rpm,row.source,row.independent,row.notice]);
    if(seen.has(identity))return false;
    seen.add(identity);
    return true;
  });
}
