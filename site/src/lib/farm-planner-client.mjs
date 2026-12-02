import {calendarCSV} from "./farm-overview.mjs";
import {captureProjectDraft,restoreProjectDraft} from "./project-record-draft.mjs";
import {formatResultCount} from "./committed-search.mjs";
import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {commitLocalRows,retainFilterValues} from "./local-record-write.mjs";
import {PLANNER_KEY,LIMIT,localDate,validEntry,readEntries,group,orderedEntries,plannerYears,seasonPlan,planCounts,plannerSnapshotMatches,updatePlannedEntry,filterPlanStatus} from "./farm-planner.mjs";
import {GARAGE_KEY,readMachines} from "./machinery.mjs";
export function mountPlanner(root){
 if(root.dataset.mounted)return;
 root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),form=q("[data-planner-form]"),fields=form.elements,fieldset=q("fieldset"),list=q("[data-planner-list]"),status=q("[data-planner-status]");
 const labels={today:7,overdue:8,upcoming:9,completed:10};
 const year=q("[data-planner-year]"),kind=q("[data-planner-kind]"),summary=q("[data-planner-summary]"),download=q("[data-planner-export]");
 const allYears=year.options[0].text,machine=q("[data-planner-machine]"),machineSelect=fields.namedItem("machine"),mc=JSON.parse(root.dataset.machineCopy),machineStatus=q("[data-planner-machine-status]");
 let machines=[];
 function machineName(id){return machines.find(m=>m.id===id)?.name||mc[4]+" ("+id+")"}
 function refreshMachines(){
  const old=machineSelect.value,filter=machine.value;let ok=true;
  try{machines=readMachines(localStorage.getItem(GARAGE_KEY))}catch{machines=[];ok=false}
  machineStatus.textContent=ok?"":mc[5];machineSelect.replaceChildren(new Option(mc[1],""));
  for(const m of machines)machineSelect.add(new Option(m.name,m.id));
  if(old&&!machines.some(m=>m.id===old)){machineSelect.add(new Option(machineName(old),old));machineStatus.textContent=mc[5]}
  machineSelect.value=old;
  machine.replaceChildren(new Option(mc[2],""),new Option(mc[1],"unassigned"));
  for(const id of retainFilterValues([...machines.map(m=>m.id),...rows.map(e=>e.machineId).filter(Boolean)],/^id:[a-z0-9-]{1,80}$/i.test(filter)?filter.slice(3):""))machine.add(new Option(machineName(id),"id:"+id));
  machine.value=[...machine.options].some(o=>o.value===filter)?filter:"";
 }
 const project=JSON.parse(root.dataset.projectCopy||"{}"),recordCount=q("[data-project-record-count]");
 const showCount=(visible,total)=>{if(recordCount)recordCount.textContent=project.records?formatResultCount(project.records,visible,total,root.dataset.lang):""};
 const clearCount=()=>{if(recordCount)recordCount.textContent=""};
 let rows=[],editing=null,raw=null,draft=null;
 const stateFilter=q("[data-planner-state]"),cancel=q("[data-planner-cancel]"),submit=form.querySelector('button[type="submit"]'),editNotice=q("[data-planner-edit-notice]");
 function updateEditor(){
  submit.textContent=editing?c[22]:c[6];cancel.hidden=!editing;
  editNotice.textContent=editing?c[24]+": "+editing.title:"";
 }
 function endEdit(){
  editing=null;if(!restoreProjectDraft(form,draft)){fields.title.value="";fields.due.value=localDate();fields.kind.value="task";machineSelect.value=""}draft=null;updateEditor();
 }
 cancel.onclick=()=>{endEdit();status.textContent="";if(load())render();fields.title.focus()};
 function stale(snapshot){
  if(plannerSnapshotMatches(rows,snapshot))return false;
  render();status.textContent=c[25];return true;
 }
 const fail=()=>{rows=[];clearCount();status.textContent=c[17];fieldset.disabled=true;year.disabled=kind.disabled=machine.disabled=stateFilter.disabled=true;filterReset.sync();list.replaceChildren();summary.replaceChildren();if(download)download.disabled=true;};
 const load=()=>{try{raw=localStorage.getItem(PLANNER_KEY);rows=readEntries(raw);fieldset.disabled=false;year.disabled=kind.disabled=machine.disabled=stateFilter.disabled=false;filterReset.sync();return true}catch{fail();return false}};
 const save=next=>{try{const saved=commitLocalRows(localStorage,PLANNER_KEY,raw,next,readEntries);if(!saved){if(load()){render();status.textContent=c[25]}return false}rows=saved.rows;raw=saved.raw;status.textContent="";render();window.dispatchEvent(new Event("tractorvs-farm-records-changed"));return true}catch{fail();return false}};
 fields.due.value=localDate();
 function render(){
  list.replaceChildren();
  refreshMachines();
  const today=localDate();
  const selected=year.value,years=retainFilterValues(plannerYears(rows),/^\d{4}$/.test(selected)&&Number(selected)>=1900&&Number(selected)<=2100?selected:"").sort().reverse();
  year.replaceChildren(new Option(allYears,""));for(const y of years)year.add(new Option(y,y));year.value=years.includes(selected)?selected:"";
  const visible=seasonPlan(rows,year.value,kind.value,machine.value),counts=planCounts(visible,today);
  summary.replaceChildren();
  const fmt=new Intl.NumberFormat(root.dataset.lang);
  for(const key of ["overdue","today","upcoming","completed"]){const li=document.createElement("li");li.textContent=c[labels[key]]+": "+fmt.format(counts[key]);summary.append(li)}
  const filtered=filterPlanStatus(visible,today,stateFilter.value);showCount(filtered.length,rows.length);if(download)download.disabled=!filtered.length;
  if(!filtered.length){const li=document.createElement("li");li.textContent=rows.length&&project.noMatches?project.noMatches:c[14];list.append(li);return}
  for(const e of orderedEntries(filtered,today)){
   const li=document.createElement("li"),label=document.createElement("span"),complete=document.createElement("button"),remove=document.createElement("button"),edit=document.createElement("button");
   label.textContent=[c[e.kind==="task"?2:3],e.title,...(e.machineId?[machineName(e.machineId)]:[]),e.due,c[labels[group(e,today)]]].join(" · ");
   complete.type=remove.type=edit.type="button";complete.textContent=c[e.done?12:11];remove.textContent=c[13];edit.textContent=c[21];
   edit.setAttribute("aria-label",c[21]+" "+e.title);edit.disabled=!!editing;
   complete.setAttribute("aria-label",complete.textContent+" "+e.title);remove.setAttribute("aria-label",remove.textContent+" "+e.title);
   edit.onclick=()=>{
    if(editing||!load()||stale(e))return;
    const pending=captureProjectDraft(form,["kind","title","machine","due"]);if(!pending){status.textContent=project.draftInvalid||c[17];return}draft=pending;
    editing={...rows.find(r=>r.id===e.id)};fields.kind.value=editing.kind;fields.title.value=editing.title;fields.due.value=editing.due;
    refreshMachines();if(editing.machineId&&![...machineSelect.options].some(o=>o.value===editing.machineId))machineSelect.add(new Option(machineName(editing.machineId),editing.machineId));
    machineSelect.value=editing.machineId||"";updateEditor();render();status.textContent=project.draftKept||"";fields.title.focus();
   };
   complete.onclick=()=>{
    if(!load()||stale(e))return;
    if(editing?.id===e.id){status.textContent=c[25];return}
    if(save(rows.map(r=>r.id===e.id?{...r,done:!e.done}:r)))fields.title.focus();
   };
   remove.onclick=()=>{
    if(editing?.id===e.id)return;
    if(window.confirm(c[19])&&load()&&!stale(e)&&save(rows.filter(r=>r.id!==e.id))){status.textContent=project.deleted||"";fields.title.focus();}
   };
   if(editing?.id===e.id)complete.disabled=remove.disabled=true;
   li.append(label,complete,edit,remove);list.append(li);
  }
 }
 form.addEventListener("submit",ev=>{
  ev.preventDefault();if(!form.reportValidity()||!load())return;
  if(editing&&stale(editing))return;
  if(!editing&&rows.length>=LIMIT){status.textContent=c[18];return}
  const selectedMachine=machineSelect.value;refreshMachines();
  // An existing orphaned machine link can be kept, never assigned as new.
  if(selectedMachine&&selectedMachine!==editing?.machineId&&!machines.some(m=>m.id===selectedMachine)){machineStatus.textContent=mc[5];return}
  const e={id:editing?.id||crypto.randomUUID(),kind:fields.kind.value,title:fields.title.value.trim(),due:fields.due.value,done:editing?.done??false,...(selectedMachine?{machineId:selectedMachine}:{})};
  if(!validEntry(e)){status.textContent=c[17];return}
  let next;try{next=editing?updatePlannedEntry(rows,editing,e):[...rows,e]}catch{status.textContent=c[17];return}
  const wasEditing=!!editing;
  if(save(next)){if(wasEditing){endEdit();render()}else fields.title.value="";status.textContent=project.saved||"";fields.title.focus()}
 });
 year.addEventListener("change",render);kind.addEventListener("change",render);machine.addEventListener("change",render);stateFilter.addEventListener("change",render);
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[year,kind,machine,stateFilter],render);
 if(download)download.onclick=()=>{if(!load())return;render();const today=localDate(),selected=filterPlanStatus(seasonPlan(rows,year.value,kind.value,machine.value),today,stateFilter.value);if(!selected.length)return;const href=URL.createObjectURL(new Blob(["\uFEFF"+calendarCSV(orderedEntries(selected,today))],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");try{a.href=href;a.download="tractorvs-farm-tasks.csv";a.click()}finally{setTimeout(()=>URL.revokeObjectURL(href),1000)}};
 window.addEventListener("tractorvs-machinery-changed",()=>{if(load())render()});
 function refresh(){if(load()){render();status.textContent=editing&&!plannerSnapshotMatches(rows,editing)?c[25]:""}}
 window.addEventListener("storage",e=>{if(e.key===PLANNER_KEY||e.key===GARAGE_KEY||e.key===null)refresh()});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
 updateEditor();if(load())render();
}
