import {captureProjectDraft,restoreProjectDraft} from "./project-record-draft.mjs";
import {formatResultCount} from "./committed-search.mjs";
import {commitLocalRows} from "./local-record-write.mjs";
import {GARAGE_KEY,MAX_MACHINES,validMachine,readMachines,serviceRemaining,replaceMachine,machineSnapshotMatches} from "./machinery.mjs";
export function mountMachinery(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),form=q("form"),f=form.elements,controls=q("fieldset"),list=q("[data-machinery-list]"),status=q("[data-machinery-status]"),cancel=q("[data-machinery-cancel]");
 const fmt=new Intl.NumberFormat(root.dataset.lang,{maximumFractionDigits:2});
 const nameInput=f.namedItem("name"),submit=form.querySelector('button[type="submit"]'),editNotice=q("[data-machinery-edit-notice]");
 const project=JSON.parse(root.dataset.projectCopy||"{}"),recordCount=q("[data-project-record-count]");
 const showCount=(visible,total)=>{if(recordCount)recordCount.textContent=project.records?formatResultCount(project.records,visible,total,root.dataset.lang):""};
 const clearCount=()=>{if(recordCount)recordCount.textContent=""};
 let rows=[],editing=null,raw=null,draft=null;
 function fail(){rows=[];clearCount();status.textContent=c[14];controls.disabled=true;list.replaceChildren()}
 function load(){try{raw=localStorage.getItem(GARAGE_KEY);rows=readMachines(raw);controls.disabled=false;return true}catch{fail();return false}}
 function reset(){editing=null;if(!restoreProjectDraft(form,draft))form.reset();draft=null;cancel.hidden=true;if(load())render();nameInput.focus()}
 function save(next){try{const saved=commitLocalRows(localStorage,GARAGE_KEY,raw,next,readMachines);if(!saved){if(load()){render();status.textContent=c[14]}return false}rows=saved.rows;raw=saved.raw;status.textContent="";render();window.dispatchEvent(new Event("tractorvs-machinery-changed"));window.dispatchEvent(new Event("tractorvs-farm-records-changed"));return true}catch{fail();return false}}
 function render(){
  list.replaceChildren();showCount(rows.length,rows.length);
  submit.textContent=editing?(project.saveChanges||c[6]):c[5];
  if(editNotice)editNotice.textContent=editing?(project.editing||c[6])+": "+editing.name:"";
  if(!rows.length){const li=document.createElement("li");li.textContent=c[11];list.append(li);return}
  for(const m of rows){
   const li=document.createElement("li"),span=document.createElement("span"),edit=document.createElement("button"),remove=document.createElement("button");
   const remaining=serviceRemaining(m);
   span.textContent=[m.name,fmt.format(m.meter)+" h",remaining===null?c[10]:remaining<=0?c[8]:c[9]+": "+fmt.format(remaining)].join(" · ");
   edit.type=remove.type="button";edit.textContent=c[6];remove.textContent=c[7];
   edit.setAttribute("aria-label",c[6]+" "+m.name);remove.setAttribute("aria-label",c[7]+" "+m.name);
   edit.disabled=!!editing;remove.disabled=editing?.id===m.id;
   edit.onclick=()=>{if(editing||!load())return;if(!machineSnapshotMatches(rows,m)){render();status.textContent=c[14];return}const pending=captureProjectDraft(form,["name","meter","target"]);if(!pending){status.textContent=project.draftInvalid||c[14];return}draft=pending;const fresh=rows.find(x=>x.id===m.id);editing={...fresh};nameInput.value=fresh.name;f.meter.value=String(fresh.meter);f.target.value=fresh.target===null?"":String(fresh.target);cancel.hidden=false;render();status.textContent=project.draftKept||"";f.meter.focus()};
   remove.onclick=()=>{
    if(editing?.id===m.id||!window.confirm(c[16])||!load())return;
    if(!machineSnapshotMatches(rows,m)){render();status.textContent=c[14];return}
    if(save(rows.filter(x=>x.id!==m.id))){if(editing?.id===m.id)reset();else nameInput.focus();status.textContent=project.deleted||""}
   };
   li.append(span,edit,remove);list.append(li);
  }
 }
 cancel.onclick=()=>{status.textContent="";reset()};
 form.addEventListener("submit",e=>{
  e.preventDefault();if(!form.reportValidity()||!load())return;
  // Keep the user's typed fields intact after a concurrent change. Cancel or
  // explicitly reopen the latest record before submitting a new edit.
  if(editing&&!machineSnapshotMatches(rows,editing)){render();status.textContent=c[14];return}
  if(!editing&&rows.length>=MAX_MACHINES){status.textContent=c[15];return}
  const m={id:editing?.id||crypto.randomUUID(),name:nameInput.value.trim(),meter:f.meter.valueAsNumber,target:f.target.value===""?null:f.target.valueAsNumber};
  if(!validMachine(m)){status.textContent=c[14];return}
  if(save(replaceMachine(rows,m))){reset();if(!controls.disabled)status.textContent=project.saved||"";}
 });
 function refresh(){if(load()){render();status.textContent=editing&&!machineSnapshotMatches(rows,editing)?c[14]:""}}
 window.addEventListener("storage",e=>{if(e.key===GARAGE_KEY||e.key===null)refresh()});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
 if(load())render();
}
