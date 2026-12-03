import {SECTIONS} from "./farm-backup.mjs";
import {validDate,group,readEntries,orderedEntries} from "./farm-planner.mjs";
import {spreadsheetSafeCell} from "./spreadsheet-safe-cell.mjs";
import {serviceRemaining,readMachines} from "./machinery.mjs";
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
export function monthTasks(rows,month,kind="",state=""){
 if(typeof month!=="string"||!validDate(month+"-01")||!["","task","maintenance"].includes(kind)||!["","open","completed"].includes(state))throw Error("invalid calendar filter");
 if(rows===null)return null;
 return readEntries(JSON.stringify(rows)).filter(e=>e.due.startsWith(month+"-")&&(!kind||e.kind===kind)&&(!state||e.done===(state==="completed"))).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
}
/** Calendar export contains only user-selected local records, never machine IDs. */
export function calendarCSV(entries){
 const rows=readEntries(JSON.stringify(entries));
 return [["date","type","description","completed"],...rows.map(e=>[e.due,e.kind,e.title,String(e.done)])].map(row=>row.map(spreadsheetSafeCell).join(",")).join("\r\n");
}


/** Move by one calendar month without a local-time or DST conversion. */
export function shiftCalendarMonth(month,delta){
 if(typeof month!=="string"||!/^\d{4}-\d{2}$/.test(month)||!validDate(month+"-01")||![-1,1].includes(delta))return null;
 const [year,m]=month.split("-").map(Number),index=year*12+m-1+delta;
 if(index<1900*12||index>2100*12+11)return null;
 return String(Math.floor(index/12)).padStart(4,"0")+"-"+String(index%12+1).padStart(2,"0");
}

/** Saved-action queues; dates are calendar dates, not a prediction or live signal.
 * Keep a damaged section unknown without suppressing the other section. */
export function farmActionQueue(rows,today){
 if(!validDate(today))throw Error("invalid local date");
 const end=new Date(today+"T00:00:00Z");end.setUTCDate(end.getUTCDate()+6);
 const cutoff=end.toISOString().slice(0,10);
 const planner=rows.planner===null?null:readEntries(JSON.stringify(rows.planner));
 const machines=rows.machines===null?null:readMachines(JSON.stringify(rows.machines));
 return {
  overdue:planner===null?null:orderedEntries(planner.filter(e=>!e.done&&e.due<today),today),
  upcoming:planner===null?null:orderedEntries(planner.filter(e=>!e.done&&e.due>=today&&e.due<=cutoff),today),
  service:machines===null?null:machines.map(m=>({name:m.name,remaining:serviceRemaining(m)})).filter(m=>m.remaining!==null&&m.remaining<=0).sort((a,b)=>a.remaining-b.remaining||a.name.localeCompare(b.name))
 };
}
