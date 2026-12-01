import { officialManufacturerSourceUrl, reviewedIndependentSourceUrl, type PublicSpec, type TractorRecord } from './catalog.ts';

import { isUnresolvedComparisonSpec } from './manufacturer-conflicts.mjs';
import { verifiedTimestamp } from './source-verification-time.mjs';

export type Evidence = { id:string; key:string; value:string; unit:string|null; context:string|null; rpm:number|null; verifiedAt:string; url:string; provenance:'manufacturer'|'independent' };
// Only approved public evidence. Never serialize evidence_text or internal QA records.
export function passport(tractor: TractorRecord): Evidence[] {
  if(new Set(tractor.specifications.map(s=>s.spec_id)).size!==tractor.specifications.length)return [];
  return tractor.specifications.flatMap((spec:PublicSpec): Evidence[] => {
    if (isUnresolvedComparisonSpec(tractor,spec)) return [];
    const key=spec.canonical_key?.trim(), value=spec.spec_value?.trim();
    if (!spec.spec_id || !key || !value || !spec.verified_at || verifiedTimestamp(spec.verified_at)===null || !spec.evidence_text?.trim()) return [];
    if(spec.rated_rpm!==null&&(!Number.isFinite(spec.rated_rpm)||spec.rated_rpm<=0))return [];
    const official=officialManufacturerSourceUrl(spec,tractor.brand_name);
    const url=official || reviewedIndependentSourceUrl(spec);
    if (!url) return [];
    return [{id:spec.spec_id,key,value,unit:spec.unit,context:spec.measurement_standard,rpm:spec.rated_rpm,verifiedAt:spec.verified_at,url,provenance:official?'manufacturer':'independent'}];
  });
}
import type { ThresholdKey } from './tractor-intelligence-core.ts';
export type { ThresholdKey } from './tractor-intelligence-core.ts';
export type Metric={value:number; evidence:Evidence};
const rules:Record<ThresholdKey,{keys:readonly string[];unit:string}>={
  power:{keys:['engine_max_power_kw','engine_power_max_iso14396_kw','engine_max_power_iso14396_kw','engine_max_power_ece_r120_kw','manufacturer_engine_power_normal_max_kw'],unit:'kw'},
  width:{keys:['overall_width','overall_width_mm'],unit:'mm'},
  height:{keys:['overall_height','overall_height_mm'],unit:'mm'},
  wheelbase:{keys:['wheelbase','wheelbase_mm'],unit:'mm'},
};
// Unknown measurement context, conflicting values, mixed conditions and ambiguous units are never guessed.
export function documentedMetric(rows:Evidence[],kind:ThresholdKey):Metric|null{
  const rule=rules[kind];
  // Do not choose a convenient numeric row if another approved row for the same
  // metric has a different unit or context. Conversion requires a reviewed rule.
  const found=rows.filter(e=>rule.keys.includes(e.key));
  if(found.some(e=>e.unit?.trim().toLowerCase()!==rule.unit))return null;
  if(!found.length||found.some(e=>!e.context?.trim()||!/^\d+(?:\.\d+)?$/.test(e.value)))return null;
  // New explicit aliases are scoped to the actual reviewed measurement labels.
  // No conversion from horsepower, no boost, no mixed max/rated pair, and no
  // assumption that two rating standards represent equivalent engine output.
  if(kind==='power'&&found.some(e=>{
    const context=e.context?.trim()||'';
    if(e.key==='engine_max_power_iso14396_kw')return e.provenance!=='manufacturer'||context!=='ISO 14396';
    if(e.key==='engine_max_power_ece_r120_kw')return e.provenance!=='manufacturer'||context!=='ECE R120, maximum power';
    if(e.key==='manufacturer_engine_power_normal_max_kw')return e.provenance!=='manufacturer'||context!=='OEM technical specification; year unspecified; Maximum in normal mode; OEM rating standard unspecified'||e.rpm!==2100;
    return /\b(?:boost|powerplus|epm)\b/i.test(context);
  }))return null;
  const distinct=new Set(found.map(e=>JSON.stringify([Number(e.value),e.context?.trim(),e.rpm])));
  const value=Number(found[0].value);
  return distinct.size===1&&Number.isFinite(value)&&value>0?{value,evidence:found[0]}:null;
}
/** Refuse a metric if any corresponding public row is unresolved or lacks the
 * approved evidence required for research. A numerically matching but unapproved
 * row can still have a different measurement context. */
export function researchMetric(tractor:TractorRecord, evidence:Evidence[],kind:ThresholdKey):Metric|null {
 const raw=tractor.specifications.filter(spec=>rules[kind].keys.includes(spec.canonical_key?.trim()||''));
 const approvedIds=new Set(evidence.map(e=>e.id));
 if(raw.some(spec=>isUnresolvedComparisonSpec(tractor,spec)||!approvedIds.has(spec.spec_id)))return null;
 return documentedMetric(evidence,kind);
}
export type ResearchRow={tractor:TractorRecord; metrics:Record<ThresholdKey,Metric|null>};
export function researchRows(tractors:TractorRecord[]):ResearchRow[]{
  return tractors.map(tractor=>{
    const p=passport(tractor);
    return {tractor,metrics:Object.fromEntries((Object.keys(rules) as ThresholdKey[]).map(k=>[k,researchMetric(tractor,p,k)])) as ResearchRow['metrics']};
  });
}
// Display variant links only for exact, nonempty market and model labels. No inference of platform or year.
const validSlug=(slug:string)=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
export function exactVariants(model:TractorRecord,tractors:TractorRecord[]):TractorRecord[]{
  if(!model.market?.trim()||!model.model_name.trim()||!model.variant?.trim())return [];
  if(new Set(tractors.map(t=>t.tractor_id)).size!==tractors.length||new Set(tractors.map(t=>t.slug)).size!==tractors.length||tractors.some(t=>!t.tractor_id||!validSlug(t.slug)))return [];
  if(!tractors.some(t=>t.tractor_id===model.tractor_id&&t.slug===model.slug&&t.brand_name===model.brand_name&&t.model_name===model.model_name&&t.market===model.market&&t.variant===model.variant&&t.model_year===model.model_year))return [];
  return tractors.filter(t=>t.tractor_id!==model.tractor_id&&t.brand_name===model.brand_name&&t.model_name===model.model_name&&t.market===model.market&&t.variant?.trim()&&t.variant!==model.variant&&t.model_year===model.model_year).sort((a,b)=>a.slug.localeCompare(b.slug,'en'));
}
// Explicit pilot grouping; no suffix-derived relationships outside reviewed candidate families.
const belarusPairs=[['922.3','922.4'],['923.3','923.4'],['952.3','952.4'],['1220.3','1220.4']];
export function evolutionCandidates(model:TractorRecord,tractors:TractorRecord[], reviewedFamilyIds:ReadonlySet<string>=new Set<string>()){
  // Explicitly disabled until original documents and exact family IDs are reviewed.
  if(!reviewedFamilyIds.has(model.tractor_id)||new Set(tractors.map(t=>t.tractor_id)).size!==tractors.length||new Set(tractors.map(t=>t.slug)).size!==tractors.length)return [];
  if(model.brand_name!=='Belarus'||model.market!=='global')return [];
  const names=belarusPairs.find(pair=>pair.includes(model.model_name));if(!names)return [];
  const candidates=tractors.filter(t=>t.brand_name===model.brand_name&&t.market===model.market&&names.includes(t.model_name)&&reviewedFamilyIds.has(t.tractor_id));
  if(candidates.length!==2||new Set(candidates.map(t=>t.model_name)).size!==2||candidates.some(t=>!validSlug(t.slug)))return [];
  const verified = candidates.flatMap(t=>{
    const e=passport(t);const code=e.filter(s=>s.key==='engine_model');const emissions=e.filter(s=>s.key==='engine_emission_standard');
    if(new Set(code.map(s=>s.value)).size!==1||new Set(emissions.map(s=>s.value)).size!==1)return [];
    return [{tractor:t,code:code[0],emissions:emissions[0]}];
  });
  return verified.length===2?verified:[];
}
// Research-only diagnostic: distinct values within the same key/unit, not automatically a conflict.
export function evidenceDifferences(evidence:Evidence[]){
  const groups=new Map<string,Evidence[]>();
  for(const e of evidence){const key=JSON.stringify([e.key,e.unit?.trim().toLowerCase()]);groups.set(key,[...(groups.get(key)||[]),e]);}
  const valueKey=(value:string)=>/^[+-]?\d+(?:\.\d+)?$/.test(value.trim())&&Number.isFinite(Number(value))?'number:'+Number(value):'text:'+value.trim();
  return [...groups.values()].filter(rows=>new Set(rows.map(e=>valueKey(e.value))).size>1).map(rows=>({rows,ambiguous:rows.some(e=>!e.context?.trim() || rows.some(other=>valueKey(other.value)!==valueKey(e.value) && other.context?.trim()===e.context?.trim() && other.rpm===e.rpm))}));
}

/** Explicit documented market scope, never a claim of local availability.
 * Preserve all records in a selected scope, including records without metrics.
 * Unknown, duplicate or invalid catalogue identities fail closed.
 */
export function documentedMarketRows(tractors:TractorRecord[], market:string):ResearchRow[]{
  if(!market.trim() || new Set(tractors.map(t=>t.tractor_id)).size!==tractors.length)return [];
  const scoped=tractors.filter(t=>t.market===market);
  if(scoped.some(t=>!t.tractor_id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.slug)))return [];
  if(new Set(scoped.map(t=>t.slug)).size!==scoped.length)return [];
  return researchRows(scoped).sort((a,b)=>a.tractor.brand_name.localeCompare(b.tractor.brand_name,'en')||a.tractor.model_name.localeCompare(b.tractor.model_name,'en',{numeric:true})||a.tractor.slug.localeCompare(b.tractor.slug,'en'));
}

/** Divide an exact documented market into bounded SSR groups without dropping records.
 * A group is a display partition, not a new market or a search-engine landing page. */
export function documentedMarketGroups(tractors:TractorRecord[],market:string,groupSize=80):TractorRecord[][] {
 if(!Number.isSafeInteger(groupSize)||groupSize<1||groupSize>80)return [];
 if(!market.trim()||new Set(tractors.map(t=>t.tractor_id)).size!==tractors.length)return [];
 const models=tractors.filter(t=>t.market===market);
 if(models.some(t=>!t.tractor_id||!validSlug(t.slug))||new Set(models.map(t=>t.slug)).size!==models.length)return [];
 models.sort((a,b)=>a.brand_name.localeCompare(b.brand_name,'en')||a.model_name.localeCompare(b.model_name,'en',{numeric:true})||a.slug.localeCompare(b.slug,'en'));
 const groups:TractorRecord[][]=[];
 for(let i=0;i<models.length;i+=groupSize)groups.push(models.slice(i,i+groupSize));
 return groups;
}
