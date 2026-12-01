import {readOverview,dailyOverview,monthTasks} from "./farm-overview.mjs";
import {localDate} from "./farm-planner.mjs";
export function mountFarmOverview(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),month=root.querySelector("[data-overview-month]"),list=root.querySelector("[data-overview-calendar]"),status=root.querySelector("[data-overview-status]"),metrics=[...root.querySelectorAll("[data-overview-metric]")],fmt=new Intl.NumberFormat(root.dataset.locale,{maximumFractionDigits:2});
 month.value=localDate().slice(0,7);month.disabled=false;
 function render(){
  let rows;try{rows=readOverview(localStorage)}catch{rows={field:null,machines:null,planner:null,accounts:null}}
  const today=localDate();
  const values=dailyOverview(rows,today);metrics.forEach((el,i)=>el.textContent=values[i]===null?"—":fmt.format(values[i]));
  status.textContent=Object.values(rows).some(x=>x===null)?c[14]:"";
  list.replaceChildren();let entries;
  try{entries=monthTasks(rows.planner,month.value)}catch{return}
  if(entries===null)return;
  if(!entries.length){const li=document.createElement("li");li.textContent=c[13];list.append(li);return}
  for(const entry of entries){const li=document.createElement("li");li.textContent=entry.due+" · "+entry.title+(entry.done?" · "+c[20]:"");list.append(li)}
 }
 month.addEventListener("change",render);
 window.addEventListener("storage",render);
 window.addEventListener("tractorvs-farm-records-changed",render);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)render()});
 render();
}
