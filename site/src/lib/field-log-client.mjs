import {captureProjectDraft,restoreProjectDraft} from "./project-record-draft.mjs";
import {formatResultCount} from "./committed-search.mjs";
import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {commitLocalRows,retainFilterValues} from "./local-record-write.mjs";
import {MAX_JOBS,JOB_TYPES,validJob,readJobsStrict,totals,csv,seasonYears,filterJobs,operationTotals,estimatedFuelCost,machineOperationTotals,filterOperation,jobSnapshotMatches,updateFieldJob,monthlyFieldSummary,monthlyFieldCsv} from "./field-log.mjs";
import {GARAGE_KEY,readMachines} from "./machinery.mjs";
import {farmAreaInHectares,AREA_SQM} from "./farm-cost.mjs";
export function mountFieldLog(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),lang=root.dataset.lang,key="tractorvs-field-log-v1";
 const q=s=>root.querySelector(s),form=q("[data-log-form]"),fields=form.elements,status=q("[data-log-status]"),list=q("[data-log-list]"),summary=q("[data-log-totals]"),download=q("[data-log-export]");
 const project=JSON.parse(root.dataset.projectCopy||"{}"),recordCount=q("[data-project-record-count]");
 const showCount=(visible,total)=>{if(recordCount)recordCount.textContent=project.records?formatResultCount(project.records,visible,total,root.dataset.lang):""};
 const clearCount=()=>{if(recordCount)recordCount.textContent=""};
 let jobs=[],editing=null,raw=null,draft=null;
 const year=q("[data-log-year]"),operations=q("[data-log-operations]"),price=q("[data-log-price]");
 const breakdown=q("[data-log-machine-breakdown]"),monthly=q("[data-field-monthly]"),monthlyBody=q("[data-field-monthly-body]"),monthlyExport=q("[data-field-monthly-export]");
 const controls=q("[data-log-ready]"),costControls=q("[data-log-cost-controls]"),machineFilter=q("[data-log-machine-filter]"),machineSelect=fields.namedItem("machine");
 let machines=[];
 const operation=q("[data-log-operation-filter]"),editCopy=JSON.parse(root.dataset.editCopy),cancel=q("[data-log-cancel]"),submit=form.querySelector('button[type="submit"]'),editNotice=q("[data-log-edit-notice]");
 const visibleJobs=()=>filterOperation(filterJobs(jobs,year.value,machineFilter.value),operation.value);
 function updateEditor(){
  submit.textContent=editing?editCopy[1]:c[6];cancel.hidden=!editing;
  editNotice.textContent=editing?editCopy[3]+": "+editing.date+" · "+c[16+JOB_TYPES.indexOf(editing.kind)]:"";
 }
 function endEdit(){
  editing=null;if(!restoreProjectDraft(form,draft)){fields.area.value="";fields.fuel.value="";fields.hours.value=""}draft=null;syncAreaBounds();updateEditor();
 }
 cancel.onclick=()=>{endEdit();status.textContent="";if(load())render();fields.area.focus()};
 function stale(snapshot){
  if(jobSnapshotMatches(jobs,snapshot))return false;
  render();status.textContent=editCopy[4];return true;
 }
 function machineName(id){return machines.find(m=>m.id===id)?.name||c[37]+" ("+id+")"}
 function refreshMachines(){
  const previous=machineSelect.value,filter=machineFilter.value,notice=q("[data-log-machinery-status]");
  try{machines=readMachines(localStorage.getItem(GARAGE_KEY));notice.textContent=""}catch{machines=[];notice.textContent=c[38]}
  machineSelect.replaceChildren(new Option(c[34],""));
  for(const m of machines)machineSelect.add(new Option(m.name,m.id));
  if(previous&&!machines.some(m=>m.id===previous)){machineSelect.add(new Option(machineName(previous),previous));notice.textContent=c[38]}
  machineSelect.value=previous;
  const ids=retainFilterValues([...machines.map(m=>m.id),...jobs.map(j=>j.machineId).filter(Boolean)],/^id:[a-z0-9-]{1,80}$/i.test(filter)?filter.slice(3):"");
  machineFilter.replaceChildren(new Option(c[35],""),new Option(c[34],"unassigned"));
  for(const id of ids)machineFilter.add(new Option(machineName(id),"id:"+id));
  machineFilter.value=[...machineFilter.options].some(o=>o.value===filter)?filter:"";
 }
 const fail=()=>{jobs=[];clearCount();status.textContent=c[13];controls.disabled=costControls.disabled=year.disabled=machineFilter.disabled=operation.disabled=download.disabled=true;filterReset.sync();list.replaceChildren();summary.replaceChildren();operations.replaceChildren();breakdown.replaceChildren();renderMonthly([]);renderCost()};
 const load=()=>{try{raw=localStorage.getItem(key);jobs=readJobsStrict(raw);controls.disabled=costControls.disabled=year.disabled=machineFilter.disabled=operation.disabled=false;filterReset.sync();return true}catch{fail();return false}};
 const format=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
 const fmt=(n,u)=>n===null?"—":format.format(n)+" "+u;
 const save=next=>{try{const saved=commitLocalRows(localStorage,key,raw,next,readJobsStrict);if(!saved){if(load()){render();status.textContent=editCopy[4]}return false}jobs=saved.rows;raw=saved.raw;status.textContent="";render();window.dispatchEvent(new Event("tractorvs-farm-records-changed"));return true}catch{fail();return false}};
 const today=new Date();fields.date.value=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 function renderCost(){
  const result=price.validity.valid?estimatedFuelCost(visibleJobs(),price.valueAsNumber):null;
  q("[data-log-cost-total]").textContent=result?format.format(result.total):"—";
  q("[data-log-cost-area]").textContent=result?format.format(result.perHa):"—";
 }
 function renderMonthly(visible){
  if(!monthly)return;
  const rows=monthlyFieldSummary(visible),monthFmt=new Intl.DateTimeFormat(lang,{year:"numeric",month:"long",timeZone:"UTC",calendar:"gregory"});
  monthlyBody.replaceChildren();monthly.hidden=!rows.length;monthlyExport.disabled=!rows.length;
  if(!rows.length){monthly.open=false;return}
  for(const row of rows){
   const tr=document.createElement("tr"),name=document.createElement("th");name.scope="row";name.textContent=monthFmt.format(new Date(row.month+"-01T00:00:00Z"));tr.append(name);
   for(const key of ["count","area","fuel","hours","rate","capacity","perHour"]){const td=document.createElement("td");td.textContent=format.format(row[key]);tr.append(td)}monthlyBody.append(tr);
  }
 }
 if(monthlyExport)monthlyExport.addEventListener("click",()=>{if(!load())return;render();const visible=visibleJobs();if(!visible.length)return;const href=URL.createObjectURL(new Blob(["\uFEFF"+monthlyFieldCsv(visible)],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");try{a.href=href;a.download="tractorvs-field-monthly.csv";a.click()}finally{setTimeout(()=>URL.revokeObjectURL(href),1000)}});
 function render(){
  refreshMachines();
  const selected=year.value,years=retainFilterValues(seasonYears(jobs),/^\d{4}$/.test(selected)&&Number(selected)>=1900&&Number(selected)<=2100?selected:"").sort().reverse();
  year.replaceChildren(new Option(c[25],""));
  for(const y of years)year.add(new Option(y,y));
  year.value=years.includes(selected)?selected:"";
  const visible=visibleJobs();showCount(visible.length,jobs.length);renderMonthly(visible);
  const t=totals(visible);summary.replaceChildren();
  operations.replaceChildren();
  for(const op of operationTotals(visible)){
   const li=document.createElement("li");
   li.textContent=[c[16+JOB_TYPES.indexOf(op.kind)],c[8]+": "+op.count,fmt(op.area,"ha"),fmt(op.fuel,"L"),fmt(op.hours,"h"),fmt(op.rate,"L/ha"),fmt(op.capacity,"ha/h")].join(" · ");
   operations.append(li);
  }
  breakdown.replaceChildren();
  for(const row of machineOperationTotals(visible)){
   const li=document.createElement("li");
   li.textContent=[row.machineId?machineName(row.machineId):c[34],c[16+JOB_TYPES.indexOf(row.kind)],c[8]+": "+row.count,fmt(row.area,"ha"),fmt(row.fuel,"L"),fmt(row.hours,"h"),fmt(row.rate,"L/ha"),fmt(row.capacity,"ha/h"),fmt(row.fuel/row.hours,"L/h")].join(" · ");
   breakdown.append(li);
  }
  if(!breakdown.childElementCount){const li=document.createElement("li");li.textContent=c[12];breakdown.append(li)}
  for(const [label,value] of [[c[20],fmt(t.area,"ha")],[c[21],fmt(t.fuel,"L")],[c[22],fmt(t.hours,"h")],[c[9],fmt(t.rate,"L/ha")],[c[10],fmt(t.capacity,"ha/h")]]){
   const box=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=label;dd.textContent=value;box.append(dt,dd);summary.append(box);
  }
  renderCost();
  list.replaceChildren();download.disabled=!visible.length;
  if(!visible.length){const li=document.createElement("li");li.textContent=jobs.length&&project.noMatches?project.noMatches:c[12];list.append(li)}
  for(const j of [...visible].sort((a,b)=>b.date.localeCompare(a.date))){
   const li=document.createElement("li"),span=document.createElement("span"),btn=document.createElement("button"),edit=document.createElement("button");
   span.textContent=[j.date,...(j.machineId?[machineName(j.machineId)]:[]),c[16+JOB_TYPES.indexOf(j.kind)],fmt(j.area,"ha"),fmt(j.fuel,"L"),fmt(j.hours,"h"),fmt(j.fuel/j.area,"L/ha")].join(" · ");
   btn.type=edit.type="button";btn.textContent=c[7];edit.textContent=editCopy[0];
   btn.setAttribute("aria-label",c[7]+" "+span.textContent);edit.setAttribute("aria-label",editCopy[0]+" "+span.textContent);
   edit.disabled=!!editing;btn.disabled=editing?.id===j.id;
   edit.onclick=()=>{
    if(editing||!load()||stale(j))return;
    const pending=captureProjectDraft(form,["date","kind","unit","machine","area","fuel","hours"]);if(!pending){status.textContent=project.draftInvalid||c[13];return}draft=pending;
    editing={...jobs.find(x=>x.id===j.id)};
    fields.date.value=editing.date;fields.kind.value=editing.kind;
    // Stored area is always hectares. Re-open it in the same base unit.
    fields.unit.value="ha";syncAreaBounds();fields.area.value=String(editing.area);
    fields.fuel.value=String(editing.fuel);fields.hours.value=String(editing.hours);
    refreshMachines();if(editing.machineId&&![...machineSelect.options].some(o=>o.value===editing.machineId))machineSelect.add(new Option(machineName(editing.machineId),editing.machineId));
    machineSelect.value=editing.machineId||"";updateEditor();render();status.textContent=project.draftKept||"";fields.area.focus();
   };
   btn.onclick=()=>{if(editing?.id===j.id||!window.confirm(project.deleteJob||c[7]))return;if(load()&&!stale(j)&&save(jobs.filter(x=>x.id!==j.id))){status.textContent=project.deleted||"";fields.area.focus()}};
   li.append(span,edit,btn);list.append(li);
  }
 }
 form.addEventListener("submit",e=>{
  e.preventDefault();if(!form.reportValidity()||!load())return;
  if(editing&&stale(editing))return;
  if(!editing&&jobs.length>=MAX_JOBS){status.textContent=c[23];return}
  let area;try{area=farmAreaInHectares(fields.area.valueAsNumber,fields.unit.value)}catch{status.textContent=c[13];return}
  const selectedMachine=machineSelect.value;refreshMachines();
  if(selectedMachine&&selectedMachine!==editing?.machineId&&!machines.some(m=>m.id===selectedMachine)){status.textContent=c[38];return}
  const j={id:editing?.id||crypto.randomUUID(),date:fields.date.value,kind:fields.kind.value,area,fuel:fields.fuel.valueAsNumber,hours:fields.hours.valueAsNumber,...(selectedMachine?{machineId:selectedMachine}:{})};
  if(!validJob(j)){status.textContent=c[13];return}
  let next;try{next=editing?updateFieldJob(jobs,editing,j):[...jobs,j]}catch{status.textContent=c[13];return}
  if(save(next)){endEdit();render();status.textContent=project.saved||c[8]+": "+jobs.length;fields.area.focus()}
 });
 function syncAreaBounds(){
  const sqm=AREA_SQM[fields.unit.value];if(!sqm)return;
  fields.area.min=String(0.001*10000/sqm);
  fields.area.max=String(100000*10000/sqm);
 }
 fields.unit.addEventListener("change",syncAreaBounds);syncAreaBounds();
 // Browser form restoration must not carry a one-session scenario price into a new document.
 price.value="";
 window.addEventListener("pageshow",e=>{if(!e.persisted){price.value="";renderCost()}});
 price.addEventListener("input",renderCost);
 year.addEventListener("change",render);
 machineFilter.addEventListener("change",render);
 operation.addEventListener("change",render);
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[year,machineFilter,operation],()=>operation.dispatchEvent(new Event("change")));
 window.addEventListener("tractorvs-machinery-changed",()=>{if(load())render()});
 download.addEventListener("click",()=>{if(!load())return;render();const visible=visibleJobs();if(!visible.length)return;const url=URL.createObjectURL(new Blob([csv(visible)],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="tractorvs-field-log.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 function refresh(){if(load()){render();status.textContent=editing&&!jobSnapshotMatches(jobs,editing)?editCopy[4]:""}}
 window.addEventListener("storage",e=>{if(e.key===key||e.key===GARAGE_KEY||e.key===null)refresh()});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
 updateEditor();if(load())render();
}
