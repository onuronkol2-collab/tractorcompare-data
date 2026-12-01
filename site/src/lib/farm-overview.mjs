import {SECTIONS} from "./farm-backup.mjs";
import {validDate,group} from "./farm-planner.mjs";
import {serviceRemaining} from "./machinery.mjs";
import {totals} from "./field-log.mjs";
export function readOverview(storage){
 const rows={};for(const [id,s] of Object.entries(SECTIONS)){try{rows[id]=s.read(storage.getItem(s.key))}catch{rows[id]=null}}return rows;
}
export function dailyOverview(rows,today){
 if(!validDate(today))throw Error("invalid local date");
 const jobs=rows.field?.filter(j=>j.date===today),summary=jobs?totals(jobs):null;
 return [
 rows.planner?.filter(e=>group(e,today)==="today").length??null,
 rows.planner?.filter(e=>group(e,today)==="overdue").length??null,
 rows.machines?.filter(m=>m.target!==null&&serviceRemaining(m)<=0).length??null,
 rows.machines?.length??null,jobs?.length??null,summary?.area??null,summary?.fuel??null,summary?.hours??null,
 rows.accounts?.filter(e=>e.type==="harvest"&&e.date.startsWith(today.slice(0,7)+"-")).length??null
 ];
}
export function monthTasks(rows,month){
 if(!validDate(month+"-01"))throw Error("invalid month");
 if(rows===null)return null;
 return rows.filter(e=>e.due.startsWith(month+"-")).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
}
