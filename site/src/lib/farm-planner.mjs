export const PLANNER_KEY="tractorvs-farm-planner-v1";
export const LIMIT=300;
export const validDate=s=>{
 if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<"1900-01-01"||s>"2100-12-31")return false;
 const d=new Date(s+"T00:00:00Z");return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;
};
export function localDate(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
export function validEntry(e){
 return !!e&&typeof e==="object"&&typeof e.id==="string"&&/^[a-z0-9-]{1,80}$/i.test(e.id)&&["task","maintenance"].includes(e.kind)&&typeof e.title==="string"&&e.title===e.title.trim()&&e.title.length>=1&&e.title.length<=120&&!/[\u0000-\u001f\u007f]/.test(e.title)&&validDate(e.due)&&typeof e.done==="boolean"&&(e.machineId===undefined||typeof e.machineId==="string"&&/^[a-z0-9-]{1,80}$/i.test(e.machineId));
}
export function readEntries(raw){
 if(raw===null)return [];
 if(typeof raw!=="string"||raw.length>200000)throw new Error("invalid storage");
 const a=JSON.parse(raw);
 if(!Array.isArray(a)||a.length>LIMIT||!a.every(validEntry)||new Set(a.map(e=>e.id)).size!==a.length)throw new Error("invalid storage");
 return a.map(({id,kind,title,due,done,machineId})=>({id,kind,title,due,done,...(machineId?{machineId}:{})}));
}
const entryGroup=(e,today)=>e.done?"completed":e.due<today?"overdue":e.due===today?"today":"upcoming";
export function group(e,today){
 if(!validEntry(e)||!validDate(today))throw new Error("invalid entry/date");
 return entryGroup(e,today);
}
export function orderedEntries(rows,today){
 if(!validDate(today)||!Array.isArray(rows))throw Error("invalid entry/date");
 const rank={overdue:0,today:1,upcoming:2,completed:3};
 // Validate even zero/one-row inputs, and compute each rank once before sorting.
 return Array.from(rows,row=>{
  if(!validEntry(row))throw Error("invalid entry/date");
  return {row,rank:rank[entryGroup(row,today)]};
 }).sort((a,b)=>a.rank-b.rank||a.row.due.localeCompare(b.row.due)||a.row.id.localeCompare(b.row.id)).map(item=>item.row);
}

/** Calendar-year plan from user-entered deadlines, never predicted work. */
export function plannerYears(rows){return [...new Set(rows.filter(validEntry).map(e=>e.due.slice(0,4)))].sort().reverse()}
export function seasonPlan(rows,year="",kind="",machine=""){
 if(typeof year!=="string"||year!==""&&(!/^\d{4}$/.test(year)||Number(year)<1900||Number(year)>2100)||!["","task","maintenance"].includes(kind)||typeof machine!=="string"||machine!==""&&machine!=="unassigned"&&!/^id:[a-z0-9-]{1,80}$/i.test(machine))throw Error("invalid planner filter");
 return rows.filter(e=>validEntry(e)&&(!year||e.due.slice(0,4)===year)&&(!kind||e.kind===kind)&&(!machine||(machine==="unassigned"?!e.machineId:e.machineId===machine.slice(3))));
}
export function planCounts(rows,today){
 if(!validDate(today)||!Array.isArray(rows))throw Error("invalid entry/date");
 const counts={today:0,overdue:0,upcoming:0,completed:0};
 for(const e of rows){
  if(!validEntry(e))throw Error("invalid entry/date");
  counts[entryGroup(e,today)]++;
 }
 return counts;
}


/** Compare normalized task fields, not unrelated rows. */
export function plannerSnapshotMatches(rows,snapshot){
 if(!Array.isArray(rows)||!validEntry(snapshot))return false;
 const found=rows.find(e=>e.id===snapshot.id);
 return validEntry(found)&&found.kind===snapshot.kind&&found.title===snapshot.title&&found.due===snapshot.due&&found.done===snapshot.done&&found.machineId===snapshot.machineId;
}
export function updatePlannedEntry(rows,snapshot,patch){
 if(!plannerSnapshotMatches(rows,snapshot))throw Error("entry changed");
 const next={id:snapshot.id,kind:patch.kind,title:patch.title,due:patch.due,done:snapshot.done,...(patch.machineId?{machineId:patch.machineId}:{})};
 if(!validEntry(next))throw Error("invalid entry");
 return readEntries(JSON.stringify(rows.map(e=>e.id===snapshot.id?next:e)));
}
export function filterPlanStatus(rows,today,status=""){
 if(!validDate(today)||!["","open","today","overdue","upcoming","completed"].includes(status))throw Error("invalid status filter");
 return rows.filter(e=>validEntry(e)&&(!status||status==="open"&&!e.done||group(e,today)===status));
}
