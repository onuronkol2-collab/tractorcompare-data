import {downloadLocalText} from "./local-text-download.mjs";
import {commitLocalRows} from "./local-record-write.mjs";
import {DECISION_KEY,MAX_DECISIONS,MAX_FILE,reviewFacts,screenModelRequirements,unambiguousReviewModels,readDecisions,decisionExport,mergeDecisionFile,evidenceChanges,decisionSnapshotMatches,decisionComparisonHref,decisionReviewText,unresolvedInspectionQuestions,reviewRequirementAssessment} from "./decision-workbench.mjs";
export function mountDecisionWorkbench(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const host=root.closest("[data-model-context]"),select=host?.querySelector("[data-equipment-model]");if(!select)return;
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),fmt=new Intl.NumberFormat(root.dataset.lang,{maximumFractionDigits:3});
 const rawModels=[...select.options].slice(1).map(o=>{try{return {slug:o.value,name:o.textContent.trim(),id:o.dataset.modelId,href:o.dataset.modelLink,facts:reviewFacts(JSON.parse(o.dataset.reviewFacts||"[]"))}}catch{return {slug:o.value,id:o.dataset.modelId,name:"",facts:[]}}});
 const models=unambiguousReviewModels(rawModels),bySlug=new Map(models.map(m=>[m.slug,m]));
 const check=[...root.querySelectorAll("[data-review-check]")],controls=q("[data-review-controls]"),screen=q("[data-screen-controls]"),fact=q("[data-screen-fact]"),minimum=q("[data-screen-min]"),history=q("[data-review-history]"),status=q("[data-review-status]"),results=q("[data-screen-results]"),screenStatus=q("[data-screen-status]"),file=q("[data-review-import]"),exp=q("[data-review-export]");
 const extraFacts=[...root.querySelectorAll("[data-screen-extra-fact]")],extraMinimums=[...root.querySelectorAll("[data-screen-extra-min]")],screenDetails=q("[data-screen-details]");
 const buyer=JSON.parse(root.dataset.buyerCopy||"{}"),progress=q("[data-review-progress]"),reviewReport=q("[data-review-report]"),reportStatus=q("[data-review-report-status]"),reportPreview=q("[data-review-report-preview]"),reportText=q("[data-review-report-text]");
 let selected="",current=null,rows=[],revision=0,storageRaw=null;
 function clearReport(){if(reportPreview){reportPreview.hidden=true;reportPreview.open=false}if(reportText)reportText.value="";if(reportStatus)reportStatus.textContent=""}
 function refreshReview(){
  const marked=check.filter(el=>el.checked).map(el=>el.value);
  if(progress)progress.textContent=buyer.checked.replace("{done}",fmt.format(marked.length)).replace("{total}",fmt.format(check.length));
  if(reviewReport)reviewReport.disabled=!current||controls.disabled;
  const questionPanel=q("[data-review-questions]");
  if(questionPanel){questionPanel.hidden=!current;const pending=new Set(unresolvedInspectionQuestions(marked,buyer.questions).map(item=>item.key));for(const li of questionPanel.querySelectorAll("[data-review-question]"))li.hidden=!pending.has(li.dataset.reviewQuestion);const all=questionPanel.querySelector("[data-review-all-marked]");if(all)all.hidden=pending.size!==0}
  clearReport();
 }
 for(const el of check)el.addEventListener("change",refreshReview);
 const compareHref=(left,right)=>decisionComparisonHref(host.dataset.comparePath||"",left?.id,right?.id);
 const selectedPanel=q("[data-selected-screen]"),coveragePanel=q("[data-screen-coverage]"),selectedRows=q("[data-selected-screen-rows]"),selectedState=q("[data-selected-screen-state]"),coverageRows=q("[data-screen-coverage-rows]");
 const clearScreen=()=>{results.replaceChildren();screenStatus.textContent="";screenDetails.textContent="";if(selectedPanel)selectedPanel.hidden=true;if(coveragePanel)coveragePanel.hidden=true;selectedRows?.replaceChildren();coverageRows?.replaceChildren();if(selectedState)selectedState.textContent=""};
 function syncExtraMinimums(){for(let i=0;i<extraFacts.length;i++)extraMinimums[i].disabled=!extraFacts[i].value}
 function populateFacts(model,changed){
  const facts=model?.facts||[];
  const controls=[fact,...extraFacts];
  for(let i=0;i<controls.length;i++){
   const el=controls[i],old=changed?"":el.value;
   const options=facts.map((f,n)=>new Option(factText(f),String(n)));
   if(i)options.unshift(new Option(c[27],""));
   el.replaceChildren(...options);
   if([...el.options].some(o=>o.value===old))el.value=old;
   else if(i)el.value="";
  }
  syncExtraMinimums();
 }
 const measureLabels=JSON.parse(root.dataset.measureLabels),factText=f=>[measureLabels[f.key.includes("pto")?0:f.key.includes("hydraulic")?1:2],f.key,fmt.format(f.value)+" "+f.unit,f.context,f.rpm===null?"":fmt.format(f.rpm)+" rpm"].filter(Boolean).join(" · ");
 function addFact(parent,f,unverified=false){const li=document.createElement("li"),a=document.createElement("a");if(unverified){li.textContent=factText(f)+" · "+f.url;parent.append(li);return}a.textContent=c[13];a.href=f.url;a.rel="noopener noreferrer";a.target="_blank";li.append(document.createTextNode(factText(f)+" · "),a);parent.append(li)}
 function modelLink(parent,m){const a=document.createElement("a");a.textContent=m.name;if(/^\/(?:(?:tr|zh|hi|pt-br|fr|de|ru|ja|es)\/)?tractors\/[a-z0-9-]+\/$/.test(m.href||""))a.href=m.href;parent.append(a)}
 function load(){try{storageRaw=localStorage.getItem(DECISION_KEY);rows=readDecisions(storageRaw);file.disabled=false;return true}catch{rows=[];status.textContent=c[14];file.disabled=exp.disabled=true;controls.disabled=true;history.replaceChildren();return false}}
 function save(next){try{const saved=commitLocalRows(localStorage,DECISION_KEY,storageRaw,next,readDecisions);if(!saved){if(load())renderHistory();status.textContent=c[14];return false}rows=saved.rows;storageRaw=saved.raw;renderHistory();status.textContent=c[15];return true}catch{status.textContent=c[14];return false}}
 function freshSnapshot(row){
  if(!load())return false;
  if(decisionSnapshotMatches(rows,row))return true;
  renderHistory();status.textContent=c[14];return false;
 }
 function renderHistory(){
  history.replaceChildren();exp.disabled=!rows.length;
  const checkLabel=key=>check.find(el=>el.value===key)?.parentElement?.textContent.trim()||key;
  for(const row of [...rows].reverse()){
   const li=document.createElement("li"),m=bySlug.get(row.slug),b=document.createElement("button"),restore=document.createElement("button"),remove=document.createElement("button"),detail=document.createElement("ul");
   li.append(document.createTextNode(row.recordedAt.slice(0,10)+" · "));if(m)modelLink(li,m);else li.append(document.createTextNode(row.slug));
   li.append(document.createTextNode(" · "+row.checked.length+"/8 "));
   b.type=restore.type=remove.type="button";b.textContent=c[16];restore.textContent=c[33];remove.textContent=c[17];restore.disabled=!m;
   b.onclick=()=>{
    detail.replaceChildren();const snapshot=document.createElement("li"),stored=document.createElement("ul");
    snapshot.textContent=row.recordedAt+" · "+c[35]+": "+(row.checked.map(checkLabel).join(" · ")||"—");
    for(const f of row.facts)addFact(stored,f,true);
    snapshot.append(stored);detail.append(snapshot);
    if(!m){const item=document.createElement("li");item.textContent=c[36];detail.append(item);return}
    const changes=evidenceChanges(row.facts,m.facts);
    if(!changes.length){const x=document.createElement("li");x.textContent=c[18];detail.append(x)}
    for(const change of changes){
     const item=document.createElement("li");item.textContent=c[{removed:19,changed:20,added:21}[change.kind]];
     const evidence=document.createElement("ul");
     if(change.before)addFact(evidence,change.before,true);
     if(change.after)addFact(evidence,change.after);
     item.append(evidence);detail.append(item);
    }
   };
   restore.onclick=()=>{
    if(!m||!window.confirm(c[34])||!freshSnapshot(row))return;
    const search=host.querySelector("[data-model-search]");
    if(search){search.value="";search.dispatchEvent(new Event("input",{bubbles:true}))}
    if(![...select.options].some(o=>o.value===row.slug)){status.textContent=c[36];return}
    select.value=row.slug;select.dispatchEvent(new Event("change",{bubbles:true}));
    if(controls.disabled||current?.slug!==row.slug){status.textContent=c[14];return}
    for(const el of check)el.checked=row.checked.includes(el.value);
    refreshReview();status.textContent=c[37];check[0]?.focus();
   };
   remove.onclick=()=>{if(window.confirm(c[22])&&freshSnapshot(row))save(rows.filter(d=>d.id!==row.id))};
   li.append(b,restore,remove,detail);history.append(li);
  }
 }

 function render(){const m=bySlug.get(select.value),changed=selected!==(m?.slug||"");if(changed){selected=m?.slug||"";for(const el of check)el.checked=false;for(const el of [minimum,...extraMinimums])el.value="";clearScreen()}
  current=m||null;controls.disabled=!m||!load();q("[data-review-model]").textContent=m?.name||(select.value?c[38]:"—");const list=q("[data-review-facts]");list.replaceChildren();for(const f of m?.facts||[])addFact(list,f);if(m&&!m.facts.length){const li=document.createElement("li");li.textContent=c[23];list.append(li)}
  populateFacts(m,changed);screen.disabled=!m?.facts.length;refreshReview();
 }
 q("[data-review-save]").onclick=()=>{if(!current||controls.disabled||select.value!==current.slug){render();return}if(!load())return;if(rows.length>=MAX_DECISIONS){status.textContent=c[24];return}save([...rows,{id:crypto.randomUUID(),slug:current.slug,recordedAt:new Date().toISOString(),facts:current.facts,checked:check.filter(x=>x.checked).map(x=>x.value)}])};
 if(reviewReport)reviewReport.onclick=()=>{
  if(!current||controls.disabled||select.value!==current.slug){render();return}clearReport();
  try{
   const report=decisionReviewText(current,check.filter(el=>el.checked).map(el=>el.value),Object.fromEntries(check.map(el=>[el.value,el.parentElement.textContent.trim()])),{...buyer,noFacts:c[23]},factText);
   reportText.value=report;reportPreview.hidden=false;
   try{downloadLocalText("tractorvs-purchase-review.txt",report)}catch{reportPreview.open=true;reportStatus.textContent=buyer.downloadFailed}
  }catch{reportStatus.textContent=c[14]}
 };
 q("[data-screen-run]").onclick=()=>{
  clearScreen();
  try{
   if(!current||select.value!==current.slug){render();return}
   const requirements=[];
   for(const [i,el] of [fact,...extraFacts].entries()){
    if(i&&!el.value)continue;
    const input=[minimum,...extraMinimums][i],reference=current?.facts[Number(el.value)],n=input.valueAsNumber;
    if(el.value===""||!input.validity.valid||!Number.isFinite(n)||!reference)throw Error("invalid");
    requirements.push({reference,minimum:n});
   }
   const result=screenModelRequirements(models,requirements,current.slug),selectedResult=reviewRequirementAssessment(current.facts,requirements);
   if(selectedPanel&&selectedRows&&selectedState){
    selectedState.textContent=buyer.states[selectedResult.state];
    for(const row of selectedResult.rows){
     const li=document.createElement("li");li.textContent=[factText(row.reference),buyer.criterionLimit+": "+fmt.format(row.minimum)+" "+row.reference.unit,buyer.criterionObserved+": "+(row.fact?fmt.format(row.fact.value)+" "+row.fact.unit:"—"),buyer.signedMargin+": "+(row.margin===null?"—":fmt.format(row.margin)+" "+row.reference.unit),buyer.states[row.state]].join(" · ");
     if(row.fact){const link=document.createElement("a");link.href=row.fact.url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=c[13];li.append(document.createTextNode(" · "),link)}
     selectedRows.append(li);
    }
    selectedPanel.hidden=false;
   }
   if(coveragePanel&&coverageRows){
    for(const [i,count] of result.coverage.entries()){
     const row=document.createElement("tr"),label=document.createElement("th");label.scope="row";label.textContent=factText(requirements[i].reference)+" · "+buyer.criterionLimit+": "+fmt.format(requirements[i].minimum)+" "+requirements[i].reference.unit;row.append(label);
     for(const key of ["matched","insufficient","unknown"]){const cell=document.createElement("td");cell.dataset.coverageState=key;cell.textContent=fmt.format(count[key]);row.append(cell)}
     coverageRows.append(row);
    }
    coveragePanel.hidden=false;
   }
   screenStatus.textContent=c[25]+": "+fmt.format(result.matches.length);
   screenDetails.textContent=[c[30]+": "+fmt.format(result.missing),c[31]+": "+fmt.format(result.insufficient),...requirements.map(({reference,minimum})=>factText(reference)+" · "+c[7]+": "+fmt.format(minimum)+" "+reference.unit)].join(" · ");
   for(const m of result.matches.slice(0,50)){
    const li=document.createElement("li");modelLink(li,bySlug.get(m.slug));const list=document.createElement("ul");
    for(const [i,f] of m.facts.entries()){addFact(list,f);const margin=document.createElement("span");margin.textContent=" · "+buyer.margin+": "+fmt.format(m.margins[i])+" "+f.unit;list.lastElementChild.append(margin)}
    li.append(list);const href=compareHref(current,bySlug.get(m.slug));if(href){const a=document.createElement("a");a.href=href;a.textContent=buyer.compareExact;li.append(a)}results.append(li);
   }
  }catch{clearScreen();screenStatus.textContent=c[14]}
 };
 for(const el of [fact,minimum,...extraFacts,...extraMinimums])for(const event of ["input","change"])el.addEventListener(event,()=>{syncExtraMinimums();clearScreen()});
 exp.onclick=()=>{if(!load())return;try{const url=URL.createObjectURL(new Blob([decisionExport(rows)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="tractorvs-purchase-decisions.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{status.textContent=c[14]}};
 file.onchange=async()=>{
  const ticket=++revision,f=file.files?.[0];if(!f)return;
  try{
   if(f.size>MAX_FILE)throw Error("invalid file");
   const raw=await f.text();
   if(ticket!==revision||!load())return;
   const next=mergeDecisionFile(raw,rows),original=storageRaw;
   if(window.confirm(c[26]+": "+(next.length-rows.length))){
    if(ticket!==revision||!load()||storageRaw!==original)throw Error("storage changed");
    save(next);
   }
  }catch{if(ticket===revision)status.textContent=c[14]}
  finally{if(ticket===revision)file.value=""}
 };
 select.addEventListener("change",render);host.querySelector("[data-model-search]")?.addEventListener("input",()=>queueMicrotask(render));window.addEventListener("hashchange",render);window.addEventListener("storage",e=>{if(e.key===DECISION_KEY||e.key===null){if(load())renderHistory();render()}});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden){if(load())renderHistory();render()}});
 if(load()){file.disabled=false;renderHistory()}render();queueMicrotask(render);
}
