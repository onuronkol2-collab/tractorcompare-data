import {PLANNER_KEY,LIMIT,localDate,validEntry,readEntries,group,orderedEntries,plannerYears,seasonPlan,planCounts} from "./farm-planner.mjs";
import {GARAGE_KEY,readMachines} from "./machinery.mjs";
export function mountPlanner(root){
 if(root.dataset.mounted)return;
 root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),form=q("[data-planner-form]"),fields=form.elements,fieldset=q("fieldset"),list=q("[data-planner-list]"),status=q("[data-planner-status]");
 const labels={today:7,overdue:8,upcoming:9,completed:10};
 const year=q("[data-planner-year]"),kind=q("[data-planner-kind]"),summary=q("[data-planner-summary]");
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
  for(const id of new Set([...machines.map(m=>m.id),...rows.map(e=>e.machineId).filter(Boolean)]))machine.add(new Option(machineName(id),"id:"+id));
  machine.value=[...machine.options].some(o=>o.value===filter)?filter:"";
 }
 let rows=[];
 const fail=()=>{status.textContent=c[17];fieldset.disabled=true;year.disabled=kind.disabled=machine.disabled=true;list.replaceChildren();summary.replaceChildren();};
 const load=()=>{try{rows=readEntries(localStorage.getItem(PLANNER_KEY));fieldset.disabled=false;year.disabled=kind.disabled=machine.disabled=false;return true}catch{fail();return false}};
 const save=next=>{try{localStorage.setItem(PLANNER_KEY,JSON.stringify(next));rows=next;status.textContent="";render();window.dispatchEvent(new Event("tractorvs-farm-records-changed"));return true}catch{fail();return false}};
 fields.due.value=localDate();
 function render(){
  list.replaceChildren();
  refreshMachines();
  const today=localDate();
  const selected=year.value,years=plannerYears(rows);
  year.replaceChildren(new Option(allYears,""));for(const y of years)year.add(new Option(y,y));year.value=years.includes(selected)?selected:"";
  const visible=seasonPlan(rows,year.value,kind.value,machine.value),counts=planCounts(visible,today);
  summary.replaceChildren();
  const fmt=new Intl.NumberFormat(root.dataset.lang);
  for(const key of ["overdue","today","upcoming","completed"]){const li=document.createElement("li");li.textContent=c[labels[key]]+": "+fmt.format(counts[key]);summary.append(li)}
  if(!visible.length){const li=document.createElement("li");li.textContent=c[14];list.append(li);return}
  for(const e of orderedEntries(visible,today)){
   const li=document.createElement("li"),label=document.createElement("span"),complete=document.createElement("button"),remove=document.createElement("button");
   label.textContent=[c[e.kind==="task"?2:3],e.title,...(e.machineId?[machineName(e.machineId)]:[]),e.due,c[labels[group(e,today)]]].join(" · ");
   complete.type=remove.type="button";complete.textContent=c[e.done?12:11];remove.textContent=c[13];
   complete.setAttribute("aria-label",complete.textContent+" "+e.title);remove.setAttribute("aria-label",remove.textContent+" "+e.title);
   complete.onclick=()=>{if(load()&&save(rows.map(r=>r.id===e.id?{...r,done:!r.done}:r)))fields.title.focus()};
   remove.onclick=()=>{if(window.confirm(c[19])&&load()&&save(rows.filter(r=>r.id!==e.id)))fields.title.focus()};
   li.append(label,complete,remove);list.append(li);
  }
 }
 form.addEventListener("submit",ev=>{
  ev.preventDefault();if(!form.reportValidity()||!load())return;
  if(rows.length>=LIMIT){status.textContent=c[18];return}
  const selectedMachine=machineSelect.value;refreshMachines();if(selectedMachine&&!machines.some(m=>m.id===selectedMachine)){machineStatus.textContent=mc[5];return}
  const e={id:crypto.randomUUID(),kind:fields.kind.value,title:fields.title.value.trim(),due:fields.due.value,done:false,...(selectedMachine?{machineId:selectedMachine}:{})};
  if(!validEntry(e)){status.textContent=c[17];return}
  if(save([...rows,e])){fields.title.value="";fields.title.focus()}
 });
 year.addEventListener("change",render);kind.addEventListener("change",render);machine.addEventListener("change",render);
 window.addEventListener("tractorvs-machinery-changed",()=>{if(load())render()});
 window.addEventListener("storage",e=>{if(e.key===PLANNER_KEY||e.key===GARAGE_KEY||e.key===null){if(load()){status.textContent="";render()}}});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&load())render()});
 if(load())render();
}
