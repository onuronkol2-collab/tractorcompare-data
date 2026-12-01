import {PLANNER_KEY,LIMIT,localDate,validEntry,readEntries,group,orderedEntries} from "./farm-planner.mjs";
export function mountPlanner(root){
 if(root.dataset.mounted)return;
 root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),form=q("[data-planner-form]"),fields=form.elements,fieldset=q("fieldset"),list=q("[data-planner-list]"),status=q("[data-planner-status]");
 const labels={today:7,overdue:8,upcoming:9,completed:10};
 let rows=[];
 const fail=()=>{status.textContent=c[17];fieldset.disabled=true;list.replaceChildren();};
 const load=()=>{try{rows=readEntries(localStorage.getItem(PLANNER_KEY));fieldset.disabled=false;return true}catch{fail();return false}};
 const save=next=>{try{localStorage.setItem(PLANNER_KEY,JSON.stringify(next));rows=next;status.textContent="";render();window.dispatchEvent(new Event("tractorvs-farm-records-changed"));return true}catch{fail();return false}};
 fields.due.value=localDate();
 function render(){
  list.replaceChildren();
  const today=localDate();
  if(!rows.length){const li=document.createElement("li");li.textContent=c[14];list.append(li);return}
  for(const e of orderedEntries(rows,today)){
   const li=document.createElement("li"),label=document.createElement("span"),complete=document.createElement("button"),remove=document.createElement("button");
   label.textContent=[c[e.kind==="task"?2:3],e.title,e.due,c[labels[group(e,today)]]].join(" · ");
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
  const e={id:crypto.randomUUID(),kind:fields.kind.value,title:fields.title.value.trim(),due:fields.due.value,done:false};
  if(!validEntry(e)){status.textContent=c[17];return}
  if(save([...rows,e])){fields.title.value="";fields.title.focus()}
 });
 window.addEventListener("storage",e=>{if(e.key===PLANNER_KEY||e.key===null){if(load()){status.textContent="";render()}}});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&load())render()});
 if(load())render();
}
