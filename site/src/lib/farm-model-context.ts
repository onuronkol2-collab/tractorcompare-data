import {passport} from "./tractor-intelligence.ts";
import {REVIEW_FIELDS,reviewFacts} from "./decision-workbench.mjs";
import {extractAdvisorFacts} from "./advisor-evidence.ts";
import {modelEvidenceAnswers} from "./model-evidence-answers.ts";
import {advisorText} from "./advisor-i18n.ts";
import {isUnresolvedComparisonSpec} from "./manufacturer-conflicts.mjs";
import {localizedPath,type Locale} from "./locales.ts";
import type {TractorRecord} from "./catalog.ts";
export function equipmentContext(tractor:TractorRecord,lang:Locale,includeReview=false){
 const safe={...tractor,specifications:tractor.specifications.filter(spec=>!isUnresolvedComparisonSpec(tractor,spec))};
 const facts=extractAdvisorFacts(safe).filter(f=>["pto","rearLift","hydraulicService","hydraulicMain"].includes(f.kind)).map(f=>({
  label:advisorText(lang,("fact_"+f.kind) as "fact_pto"),value:f.value+(f.unit?" "+f.unit:""),source:f.sourceUrl
 }));
 const power=modelEvidenceAnswers(safe,lang).find(item=>item.id==="pto-power");
 if(power)facts.push({label:power.question,value:power.answer,source:power.sourceUrl});
 const evidence=includeReview?passport(tractor):[];
 const review=includeReview?reviewFacts(Object.entries(REVIEW_FIELDS).flatMap(([key,unit])=>{
  const raw=tractor.specifications.filter(s=>s.canonical_key?.trim()===key),approved=evidence.filter(s=>s.key===key);
  if(!raw.length||raw.length!==approved.length||approved.some(s=>!s.context?.trim()||!/^\d+(?:\.\d+)?$/.test(s.value)))return [];
  const normalized=approved.map(s=>({key,unit:s.unit?.trim().toLowerCase()==="lpm"?"l/min":s.unit?.trim().toLowerCase(),context:s.context!.trim(),rpm:s.rpm,value:Number(s.value),url:s.url}));
  if(normalized.some(s=>s.unit!==unit)||new Set(normalized.map(s=>JSON.stringify([s.value,s.context,s.rpm]))).size!==1)return [];
  return normalized.slice(0,1);
 })):[];
 return {review,id:tractor.tractor_id,slug:tractor.slug,name:[tractor.brand_name,tractor.model_name,tractor.variant,tractor.market,tractor.model_year].filter(Boolean).join(" · "),href:localizedPath(lang,"/tractors/"+tractor.slug+"/"),facts};
}
