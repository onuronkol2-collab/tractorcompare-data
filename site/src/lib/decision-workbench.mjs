// A research screen, never a compatibility certification or price estimate.
export const DECISION_KEY="tractorvs:purchase-decisions:v1", MAX_DECISIONS=50;
// Preserve the existing local-array cap; the portable wrapper adds bytes.
export const MAX_DECISION_ROWS_BYTES=262144;
const FORMAT="tractorvs-purchase-decisions";
const ENVELOPE_BYTES=JSON.stringify({format:FORMAT,version:1,records:[]}).length-2;
export const MAX_FILE=MAX_DECISION_ROWS_BYTES+ENVELOPE_BYTES;
export const REVIEW_FIELDS=Object.freeze({
 pto_power_hp:"hp",rear_pto_power_hp:"hp",hydraulic_service_flow_standard_lpm:"l/min",hydraulic_main_flow:"l/min",hydraulic_implement_flow:"l/min",rear_lift_capacity:"kg",rear_lift_capacity_kg:"kg",rear_hitch_lift_capacity_kg:"kg"
});
const str=(v,n)=>typeof v==="string"&&v.length>0&&v.length<=n&&v.trim()===v&&!/[\u0000-\u001f\u007f]/.test(v);
const slug=v=>typeof v==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)&&v.length<=160;
const exactId=v=>typeof v==="string"&&v.length===36&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)?v.toLowerCase():null;
export function safeSource(v){if(typeof v!=="string"||v.length>2048)return false;try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password}catch{return false}}
const num=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
export function validFact(f){return !!f&&Object.hasOwn(REVIEW_FIELDS,f.key)&&f.unit===REVIEW_FIELDS[f.key]&&num(f.value,0.001,1e9)&&str(f.context,400)&&(f.rpm===null||num(f.rpm,1,100000))&&safeSource(f.url)}
export function sameMeasure(a,b){return validFact(a)&&validFact(b)&&a.key===b.key&&a.unit===b.unit&&a.context===b.context&&a.rpm===b.rpm}
export function reviewFacts(rows){if(!Array.isArray(rows))return [];return rows.filter(validFact).filter((f,i,a)=>a.findIndex(x=>sameMeasure(f,x))===i&&!a.some(x=>sameMeasure(f,x)&&x.value!==f.value)).map(({key,unit,context,rpm,value,url})=>({key,unit,context,rpm,value,url}))}
/** Reject ambiguous slugs and UUIDs, including rows with invalid display data.
 * Callers may omit IDs for numerical-only screens, but comparison links always require them. */
export function unambiguousReviewModels(models){
 if(!Array.isArray(models))throw Error("invalid models");
 const counts=new Map(),ids=new Map();
 for(const m of models){if(slug(m?.slug))counts.set(m.slug,(counts.get(m.slug)||0)+1);const id=exactId(m?.id);if(id)ids.set(id,(ids.get(id)||0)+1);}
 return models.filter(m=>{const id=exactId(m?.id);return slug(m?.slug)&&str(m.name,400)&&counts.get(m.slug)===1&&(!id||ids.get(id)===1)});
}
export function screenModels(models,reference,minimum,excluded=""){
 if(!validFact(reference)||!num(minimum,0,1e9)||!Array.isArray(models))throw Error("invalid screen");
 const out=[];
 for(const m of unambiguousReviewModels(models)){if(m.slug===excluded)continue;
  const f=reviewFacts(m.facts).find(x=>sameMeasure(x,reference));if(f&&f.value>=minimum)out.push({slug:m.slug,name:m.name,fact:f,margin:f.value-minimum})}
 return out.sort((a,b)=>a.margin-b.margin||a.slug.localeCompare(b.slug));
}
/** Intersect up to three independently documented requirements. Never sum
 * margins measured in different units. Order by the first requirement's
 * excess above the user-entered minimum, then stable model identity. */
function validatedRequirements(requirements){
 if(!Array.isArray(requirements)||requirements.length<1||requirements.length>3)throw Error("invalid requirements");
 const req=Array.from(requirements);
 if(req.some(r=>!r||!validFact(r.reference)||!num(r.minimum,0,1e9))||
    req.some((r,i)=>req.slice(0,i).some(s=>sameMeasure(r.reference,s.reference))))throw Error("invalid requirements");
 return req;
}
function assessRequirements(facts,req){
 const available=reviewFacts(facts);
 return req.map(({reference,minimum})=>{
  const fact=available.find(f=>sameMeasure(f,reference))??null,margin=fact===null?null:fact.value-minimum;
  return {reference,minimum,fact,margin,state:margin===null?"unknown":margin<0?"insufficient":"matched"};
 });
}
/** Evaluate an exact model, preserving unknown or conflicting evidence. */
export function reviewRequirementAssessment(facts,requirements){
 const rows=assessRequirements(facts,validatedRequirements(requirements));
 return {rows,state:rows.some(r=>r.state==="insufficient")?"insufficient":rows.some(r=>r.state==="unknown")?"unknown":"matched"};
}
export function screenModelRequirements(models,requirements,excluded=""){
 if(!Array.isArray(models))throw Error("invalid requirements");
 const req=validatedRequirements(requirements);
 const matches=[],coverage=req.map(()=>({matched:0,insufficient:0,unknown:0}));let missing=0,insufficient=0;
 for(const m of unambiguousReviewModels(models)){
  if(m.slug===excluded)continue;
  const assessed=assessRequirements(m.facts,req);
  assessed.forEach((row,i)=>coverage[i][row.state]++);
  // Preserve the existing exclusive aggregate counts. Per-criterion coverage
  // exposes known failures even when a different criterion is unknown.
  if(assessed.some(r=>r.state==="unknown")){missing++;continue}
  if(assessed.some(r=>r.state==="insufficient")){insufficient++;continue}
  const facts=assessed.map(r=>r.fact),margins=assessed.map(r=>r.margin);
  matches.push({slug:m.slug,name:m.name,facts,margins});
 }
 matches.sort((a,b)=>a.margins[0]-b.margins[0]||a.slug.localeCompare(b.slug));
 return {matches,missing,insufficient,coverage};
}
const checkKeys=["identity","history","safety","engine","drive","hydraulic","tyres","mechanic"];
export const INSPECTION_KEYS=Object.freeze(checkKeys);
const validTime=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
export function validDecision(d){return !!d&&typeof d.id==="string"&&/^[a-z0-9-]{1,80}$/i.test(d.id)&&slug(d.slug)&&validTime(d.recordedAt)&&Array.isArray(d.facts)&&d.facts.length<=8&&d.facts.every(validFact)&&reviewFacts(d.facts).length===d.facts.length&&Array.isArray(d.checked)&&d.checked.length<=8&&Array.from(d.checked).every(k=>checkKeys.includes(k))&&new Set(d.checked).size===d.checked.length}
export function readDecisions(raw){if(raw===null)return [];if(typeof raw!=="string"||raw.length>MAX_DECISION_ROWS_BYTES||new TextEncoder().encode(raw).length>MAX_DECISION_ROWS_BYTES)throw Error("invalid storage");const rows=JSON.parse(raw);if(!Array.isArray(rows)||rows.length>MAX_DECISIONS||!rows.every(validDecision)||new Set(rows.map(d=>d.id)).size!==rows.length)throw Error("invalid storage");return rows.map(d=>({id:d.id,slug:d.slug,recordedAt:d.recordedAt,checked:[...d.checked],facts:reviewFacts(d.facts)}))}
export function decisionExport(rows){const valid=readDecisions(JSON.stringify(rows));const raw=JSON.stringify({format:FORMAT,version:1,records:valid});if(new TextEncoder().encode(raw).length>MAX_FILE)throw Error("invalid file");return raw}
export function mergeDecisionFile(raw,existing){if(typeof raw!=="string"||raw.length>MAX_FILE||new TextEncoder().encode(raw).length>MAX_FILE)throw Error("invalid file");const f=JSON.parse(raw);if(!f||Object.keys(f).length!==3||f.format!==FORMAT||f.version!==1)throw Error("invalid file");const old=readDecisions(JSON.stringify(existing)),fresh=readDecisions(JSON.stringify(f.records));const map=new Map(old.map(d=>[d.id,d]));for(const d of fresh){if(map.has(d.id)&&JSON.stringify(map.get(d.id))!==JSON.stringify(d))throw Error("record conflict");map.set(d.id,d)}return readDecisions(JSON.stringify([...map.values()]))}
export function evidenceChanges(oldFacts,currentFacts){const before=reviewFacts(oldFacts),now=reviewFacts(currentFacts),out=[];for(const old of before){const f=now.find(x=>sameMeasure(x,old));if(!f)out.push({kind:"removed",before:old,after:null});else if(f.value!==old.value||f.url!==old.url)out.push({kind:"changed",before:old,after:f})}for(const f of now)if(!before.some(x=>sameMeasure(x,f)))out.push({kind:"added",before:null,after:f});return out}


/** Compare the canonical local snapshot before deleting or restoring it. */
export function decisionSnapshotMatches(rows,snapshot){
 if(!Array.isArray(rows)||!validDecision(snapshot))return false;
 const found=rows.find(r=>r.id===snapshot.id);
 if(!validDecision(found))return false;
 try{return JSON.stringify(readDecisions(JSON.stringify([found])))===JSON.stringify(readDecisions(JSON.stringify([snapshot])))}catch{return false}
}

/** Local comparison navigation only; reject noncanonical paths and duplicate model IDs. */
export function decisionComparisonHref(path,left,right){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(typeof path!=="string"||!["/compare/",...["tr","zh","hi","pt-br","fr","de","ru","ja","es"].map(lang=>"/"+lang+"/compare/")].includes(path)||typeof left!=="string"||typeof right!=="string"||left.length!==36||right.length!==36||!uuid.test(left)||!uuid.test(right)||left.toLowerCase()===right.toLowerCase())return null;
 return path+"?"+new URLSearchParams({left,right}).toString();
}
/** Questions are for independent clarification, not operational tests. */
export function unresolvedInspectionQuestions(checked,questions){
 if(!Array.isArray(checked)||Array.from(checked).some(k=>!checkKeys.includes(k))||new Set(checked).size!==checked.length||!questions||checkKeys.some(k=>!str(questions[k],1000)))throw Error("invalid inspection questions");
 return checkKeys.filter(key=>!checked.includes(key)).map(key=>({key,question:questions[key]}));
}
/** Current in-memory review, not saved or imported history and not a certification.
 * Keep full bounded public evidence URLs and explicitly include unchecked items. */
export function decisionReviewText(model,checked,labels,copy,formatFact){
 if(!model||!slug(model.slug)||!str(model.name,400)||!Array.isArray(model.facts)||model.facts.length>8||model.facts.length!==reviewFacts(model.facts).length||!Array.isArray(checked)||Array.from(checked).some(k=>!checkKeys.includes(k))||new Set(checked).size!==checked.length||typeof formatFact!=="function")throw Error("invalid review");
 for(const key of ["report","reportNote","checkedByUser","notChecked","noFacts"])if(!str(copy?.[key],1500))throw Error("invalid copy");
 if(checkKeys.some(k=>!str(labels?.[k],500)))throw Error("invalid labels");
 const lines=["TractorVS — "+copy.report,model.name+" ("+model.slug+")",copy.reportNote,"",...checkKeys.map(k=>labels[k]+": "+(checked.includes(k)?copy.checkedByUser:copy.notChecked)),""];
 for(const f of reviewFacts(model.facts)){const description=formatFact(f);if(!str(description,1000))throw Error("invalid measurement label");lines.push(description,f.url,"")}
 if(!model.facts.length)lines.push(copy.noFacts);
 if(copy.questions){if(!str(copy.unresolved,500)||!str(copy.allMarked,1000))throw Error("invalid question labels");const pending=unresolvedInspectionQuestions(checked,copy.questions);lines.push("",copy.unresolved,...(pending.length?pending.map(item=>labels[item.key]+" — "+item.question):[copy.allMarked]));}
 return lines.join("\n");
}
