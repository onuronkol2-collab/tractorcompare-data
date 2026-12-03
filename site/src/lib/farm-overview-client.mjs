import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {SECTIONS} from "./farm-backup.mjs";
import {readOverview,dailyOverview,monthTasks,calendarCSV,shiftCalendarMonth,farmActionQueue} from "./farm-overview.mjs";
import {localDate,validDate} from "./farm-planner.mjs";
export function mountFarmOverview(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),month=q("[data-overview-month]"),kind=q("[data-overview-kind]"),state=q("[data-overview-state]"),current=q("[data-overview-current]"),download=q("[data-overview-csv]"),date=q("[data-overview-date]"),count=q("[data-overview-count]"),list=q("[data-overview-calendar]"),status=q("[data-overview-status]"),metrics=[...root.querySelectorAll("[data-overview-metric]")],fmt=new Intl.NumberFormat(root.dataset.locale,{maximumFractionDigits:2});
 const dateFmt=new Intl.DateTimeFormat(root.dataset.locale,{year:"numeric",month:"short",day:"numeric",timeZone:"UTC",calendar:"gregory"});
 const displayDate=s=>dateFmt.format(new Date(s+"T00:00:00Z"));
 const prev=q("[data-overview-prev]"),next=q("[data-overview-next]"),queue=q("[data-farm-action-queue]"),p=JSON.parse(root.dataset.contentCopy||"{}");
 let lastToday="";
 month.value=localDate().slice(0,7);
 for(const el of [month,kind,state,current])el.disabled=false;
 function read(){try{return readOverview(localStorage)}catch{return {field:null,machines:null,planner:null,accounts:null}}}
 function renderQueue(rows,today){
  if(!queue)return;
  const out=validDate(today)?farmActionQueue(rows,today):{overdue:null,upcoming:null,service:null};
  const renderList=(key,records,label)=>{
   const ul=queue.querySelector("[data-farm-actions="+key+"]"),count=queue.querySelector("[data-farm-action-count="+key+"]");
   if(!ul||!count)return;ul.replaceChildren();count.textContent="";
   if(records===null){const li=document.createElement("li");li.textContent=c[14];ul.append(li);return}
   if(!records.length){const li=document.createElement("li");li.textContent=p.noDue;ul.append(li);return}
   const shown=records.slice(0,8);
   count.textContent=p.showing.replace("{visible}",fmt.format(shown.length)).replace("{total}",fmt.format(records.length));
   for(const record of shown){const li=document.createElement("li");li.textContent=label(record);ul.append(li)}
  };
  for(const key of ["overdue","upcoming"])renderList(key,out[key],entry=>[displayDate(entry.due),c[entry.kind==="task"?22:23],entry.title].join(" · "));
  renderList("service",out.service,m=>m.name+" · "+fmt.format(m.remaining===0?0:-m.remaining)+" h "+p.pastTarget);
 }
 function render(){
  const rows=read(),today=localDate();lastToday=today;
  date.textContent=validDate(today)?displayDate(today):"—";
  const values=validDate(today)?dailyOverview(rows,today):metrics.map(()=>null);
  metrics.forEach((el,i)=>el.textContent=values[i]===null?"—":fmt.format(values[i]));
  status.textContent=Object.values(rows).some(x=>x===null)||!validDate(today)?c[14]:"";
  renderQueue(rows,today);
  list.replaceChildren();count.textContent="";download.disabled=true;
  if(prev)prev.disabled=shiftCalendarMonth(month.value,-1)===null;if(next)next.disabled=shiftCalendarMonth(month.value,1)===null;
  if(!validDate(month.value+"-01")){count.textContent=root.dataset.invalidMonth||"";return}
  let entries;try{entries=monthTasks(rows.planner,month.value,kind.value,state.value)}catch{return}
  if(entries===null)return;
  count.textContent=c[28]+": "+fmt.format(entries.length);download.disabled=!entries.length;
  if(!entries.length){const li=document.createElement("li");li.textContent=kind.value||state.value?c[29]:c[13];list.append(li);return}
  for(const entry of entries){const li=document.createElement("li");li.textContent=[displayDate(entry.due),c[entry.kind==="task"?22:23],entry.title,c[entry.done?20:25]].join(" · ");list.append(li)}
 }
 for(const el of [month,kind,state])el.addEventListener("change",render);
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[kind,state],render);
 current.onclick=()=>{month.value=localDate().slice(0,7);render();month.focus()};
 const move=(delta,button)=>{const value=shiftCalendarMonth(month.value,delta);if(value===null)return;month.value=value;render();if(button.disabled)month.focus()};
 if(prev)prev.onclick=()=>move(-1,prev);if(next)next.onclick=()=>move(1,next);
 download.onclick=()=>{
  const selected={month:month.value,kind:kind.value,state:state.value};
  let entries;try{entries=monthTasks(read().planner,selected.month,selected.kind,selected.state)}catch{render();return}
  if(!entries?.length){render();return}
  const href=URL.createObjectURL(new Blob(["\uFEFF"+calendarCSV(entries)],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=href;a.download="tractorvs-farm-calendar-"+selected.month+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
 };
 const keys=new Set(Object.values(SECTIONS).map(s=>s.key));
 window.addEventListener("storage",e=>{if(e.key===null||keys.has(e.key))render()});
 window.addEventListener("tractorvs-farm-records-changed",render);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)render()});
 // Local midnight and clock/time-zone changes must not leave today's totals stale.
 // The selected calendar month is never silently changed.
 window.setInterval(()=>{if(!document.hidden&&localDate()!==lastToday)render()},30000);
 render();
}
