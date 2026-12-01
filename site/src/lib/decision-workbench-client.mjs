import {DECISION_KEY,MAX_DECISIONS,MAX_FILE,reviewFacts,screenModels,readDecisions,decisionExport,mergeDecisionFile,evidenceChanges} from "./decision-workbench.mjs";
export function mountDecisionWorkbench(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const host=root.closest("[data-model-context]"),select=host?.querySelector("[data-equipment-model]");if(!select)return;
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),fmt=new Intl.NumberFormat(root.dataset.lang,{maximumFractionDigits:3});
 const models=[...select.options].slice(1).flatMap(o=>{try{return [{slug:o.value,name:o.textContent.trim(),href:o.dataset.modelLink,facts:reviewFacts(JSON.parse(o.dataset.reviewFacts||"[]"))}]}catch{return []}}),bySlug=new Map(models.map(m=>[m.slug,m]));
 const check=[...root.querySelectorAll("[data-review-check]")],controls=q("[data-review-controls]"),screen=q("[data-screen-controls]"),fact=q("[data-screen-fact]"),minimum=q("[data-screen-min]"),history=q("[data-review-history]"),status=q("[data-review-status]"),results=q("[data-screen-results]"),screenStatus=q("[data-screen-status]"),file=q("[data-review-import]"),exp=q("[data-review-export]");
 let selected="",current=null,rows=[],revision=0;
 const measureLabels=JSON.parse(root.dataset.measureLabels),factText=f=>[measureLabels[f.key.includes("pto")?0:f.key.includes("hydraulic")?1:2],f.key,fmt.format(f.value)+" "+f.unit,f.context,f.rpm===null?"":fmt.format(f.rpm)+" rpm"].filter(Boolean).join(" · ");
 function addFact(parent,f,unverified=false){const li=document.createElement("li"),a=document.createElement("a");if(unverified){li.textContent=factText(f)+" · "+f.url;parent.append(li);return}a.textContent=c[13];a.href=f.url;a.rel="noopener noreferrer";a.target="_blank";li.append(document.createTextNode(factText(f)+" · "),a);parent.append(li)}
 function modelLink(parent,m){const a=document.createElement("a");a.textContent=m.name;if(/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/[a-z0-9-]+\/$/.test(m.href||""))a.href=m.href;parent.append(a)}
 function load(){try{rows=readDecisions(localStorage.getItem(DECISION_KEY));file.disabled=false;return true}catch{status.textContent=c[14];file.disabled=exp.disabled=true;controls.disabled=true;history.replaceChildren();return false}}
 function save(next){try{const valid=readDecisions(JSON.stringify(next));localStorage.setItem(DECISION_KEY,JSON.stringify(valid));rows=valid;renderHistory();status.textContent=c[15];return true}catch{status.textContent=c[14];return false}}
 function renderHistory(){history.replaceChildren();exp.disabled=!rows.length;
  for(const row of [...rows].reverse()){const li=document.createElement("li"),m=bySlug.get(row.slug),b=document.createElement("button"),remove=document.createElement("button"),detail=document.createElement("ul");
   li.append(document.createTextNode(row.recordedAt.slice(0,10)+" · "));if(m)modelLink(li,m);else li.append(document.createTextNode(row.slug));
   li.append(document.createTextNode(" · "+row.checked.length+"/8 "));
   b.type=remove.type="button";b.textContent=c[16];remove.textContent=c[17];b.disabled=!m;
   b.onclick=()=>{if(!m)return;detail.replaceChildren();const snapshot=document.createElement("li"),stored=document.createElement("ul");snapshot.textContent=row.recordedAt;for(const f of row.facts)addFact(stored,f,true);snapshot.append(stored);detail.append(snapshot);const changes=evidenceChanges(row.facts,m.facts);if(!changes.length){const x=document.createElement("li");x.textContent=c[18];detail.append(x)}
    for(const change of changes){const item=document.createElement("li");item.textContent=c[{removed:19,changed:20,added:21}[change.kind]];const evidence=document.createElement("ul");if(change.before)addFact(evidence,change.before,true);if(change.after)addFact(evidence,change.after);item.append(evidence);detail.append(item)}};
   remove.onclick=()=>{if(window.confirm(c[22])&&load())save(rows.filter(d=>d.id!==row.id))};li.append(b,remove,detail);history.append(li)}
 }
 function render(){const m=bySlug.get(select.value);if(selected!==(m?.slug||"")){selected=m?.slug||"";for(const el of check)el.checked=false;minimum.value="";results.replaceChildren();screenStatus.textContent=""}
  current=m||null;controls.disabled=!m||!load();q("[data-review-model]").textContent=m?.name||"—";const list=q("[data-review-facts]");list.replaceChildren();for(const f of m?.facts||[])addFact(list,f);if(m&&!m.facts.length){const li=document.createElement("li");li.textContent=c[23];list.append(li)}
  fact.replaceChildren(...(m?.facts||[]).map((f,i)=>new Option(factText(f),String(i))));screen.disabled=!m?.facts.length;
 }
 q("[data-review-save]").onclick=()=>{if(!current||!load())return;if(rows.length>=MAX_DECISIONS){status.textContent=c[24];return}save([...rows,{id:crypto.randomUUID(),slug:current.slug,recordedAt:new Date().toISOString(),facts:current.facts,checked:check.filter(x=>x.checked).map(x=>x.value)}])};
 q("[data-screen-run]").onclick=()=>{results.replaceChildren();try{const reference=current?.facts[Number(fact.value)],n=minimum.valueAsNumber;if(!minimum.validity.valid||!reference)throw Error("invalid");const found=screenModels(models,reference,n,current.slug);screenStatus.textContent=c[25]+": "+found.length;for(const m of found.slice(0,50)){const li=document.createElement("li");modelLink(li,bySlug.get(m.slug));const list=document.createElement("ul");addFact(list,m.fact);li.append(list);results.append(li)}}catch{screenStatus.textContent=c[14]}};
 for(const el of [fact,minimum])el.addEventListener("input",()=>{results.replaceChildren();screenStatus.textContent=""});
 exp.onclick=()=>{if(!load())return;try{const url=URL.createObjectURL(new Blob([decisionExport(rows)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="tractorvs-purchase-decisions.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{status.textContent=c[14]}};
 file.onchange=async()=>{
  const ticket=++revision,f=file.files?.[0];if(!f)return;
  try{
   if(f.size>MAX_FILE)throw Error("invalid file");
   const raw=await f.text();
   if(ticket!==revision||!load())return;
   const next=mergeDecisionFile(raw,rows),original=JSON.stringify(rows);
   if(window.confirm(c[26]+": "+(next.length-rows.length))){
    if(ticket!==revision||!load()||JSON.stringify(rows)!==original)throw Error("storage changed");
    save(next);
   }
  }catch{if(ticket===revision)status.textContent=c[14]}
  finally{if(ticket===revision)file.value=""}
 };
 select.addEventListener("change",render);host.querySelector("[data-model-search]")?.addEventListener("input",()=>queueMicrotask(render));window.addEventListener("hashchange",render);window.addEventListener("storage",e=>{if(e.key===DECISION_KEY||e.key===null){if(load())renderHistory();render()}});
 if(load()){file.disabled=false;renderHistory()}render();queueMicrotask(render);
}
