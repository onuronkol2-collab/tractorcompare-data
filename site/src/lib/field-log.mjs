import {spreadsheetSafeCell} from "./spreadsheet-safe-cell.mjs";
export const MAX_JOBS=500;
export const JOB_TYPES=["plough","harrow","seed","other"];
export function validJob(j){
 if(!j||typeof j!=="object"||typeof j.id!=="string"||!/^[a-z0-9-]{1,80}$/i.test(j.id)||!JOB_TYPES.includes(j.kind)||typeof j.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(j.date))return false;
 const d=new Date(j.date+"T00:00:00Z");
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===j.date&&j.date>="1900-01-01"&&j.date<="2100-12-31"&&(j.machineId===undefined||typeof j.machineId==="string"&&/^[a-z0-9-]{1,80}$/i.test(j.machineId))&&Number.isFinite(j.area)&&j.area>=0.001&&j.area<=100000&&Number.isFinite(j.fuel)&&j.fuel>=0&&j.fuel<=1000000&&Number.isFinite(j.hours)&&j.hours>=0.01&&j.hours<=10000;
}
export function readJobs(raw){
 try{const parsed=JSON.parse(raw);if(!Array.isArray(parsed))return [];const seen=new Set();return parsed.slice(0,MAX_JOBS).filter(j=>validJob(j)&&!seen.has(j.id)&&seen.add(j.id)).map(({id,date,kind,area,fuel,hours,machineId})=>({id,date,kind,area,fuel,hours,...(machineId?{machineId}:{})}));}catch{return []}
}
export function totals(rows){
 const sum=rows.reduce((a,j)=>({area:a.area+j.area,fuel:a.fuel+j.fuel,hours:a.hours+j.hours}),{area:0,fuel:0,hours:0});
 return {...sum,rate:sum.area?sum.fuel/sum.area:null,capacity:sum.hours?sum.area/sum.hours:null};
}
export function csv(rows){
 const valid=rows.filter(validJob),assigned=valid.some(j=>j.machineId);
 return ["date,operation,area_ha,diesel_l,hours"+(assigned?",machine_id":""),...valid.map(j=>[j.date,j.kind,j.area,j.fuel,j.hours,...(assigned?[j.machineId?.startsWith("-")?"\'"+j.machineId:j.machineId||""]:[])].join(","))].join("\r\n");
}

/** Calendar-year grouping uses recorded dates, not current device time. */
export function seasonYears(rows){
 return [...new Set(rows.filter(validJob).map(j=>j.date.slice(0,4)))].sort().reverse();
}
export function seasonJobs(rows,year){
 return rows.filter(j=>validJob(j)&&(!year||j.date.slice(0,4)===year));
}
export function operationTotals(rows){
 // Partition valid jobs once; retain the existing operation order and
 // weighted totals, never count an invalid record as a completed operation.
 const groups=new Map(JOB_TYPES.map(kind=>[kind,[]]));
 for(const job of rows)if(validJob(job))groups.get(job.kind).push(job);
 return [...groups].filter(([,jobs])=>jobs.length>0).map(([kind,jobs])=>({kind,...totals(jobs),count:jobs.length}));
}

/** Single-price scenario over recorded valid jobs, never a historical expense claim. */
export function estimatedFuelCost(rows,price){
 if(!Number.isFinite(price)||price<0||price>1e9)return null;
 const valid=rows.filter(validJob);if(!valid.length)return null;
 const t=totals(valid);return {total:t.fuel*price,perHa:t.fuel*price/t.area};
}

/** For interactive writes: reject damaged records instead of silently discarding them. */
export function readJobsStrict(raw){
 if(raw===null)return [];
 if(typeof raw!=="string"||raw.length>1000000)throw Error("invalid field records");
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows)||rows.length>MAX_JOBS||!rows.every(validJob)||new Set(rows.map(j=>j.id)).size!==rows.length)throw Error("invalid field records");
 return rows.map(({id,date,kind,area,fuel,hours,machineId})=>({id,date,kind,area,fuel,hours,...(machineId?{machineId}:{})}));
}

export function filterJobs(rows,year,machine=""){return seasonJobs(rows,year).filter(j=>!machine||(machine==="unassigned"?!j.machineId:/^id:[a-z0-9-]{1,80}$/i.test(machine)&&j.machineId===machine.slice(3)))}

/** Actual recorded results per machine AND operation; no model-wide performance claim. */
export function machineOperationTotals(rows){
 const buckets=new Map();
 for(const j of rows){if(!validJob(j))continue;const machineId=j.machineId??null,key=JSON.stringify([machineId,j.kind]);if(!buckets.has(key))buckets.set(key,{machineId,kind:j.kind,jobs:[]});buckets.get(key).jobs.push(j)}
 return [...buckets.values()].map(({machineId,kind,jobs})=>({machineId,kind,count:jobs.length,...totals(jobs)})).sort((a,b)=>(a.machineId??"").localeCompare(b.machineId??"")||JOB_TYPES.indexOf(a.kind)-JOB_TYPES.indexOf(b.kind));
}


export function filterOperation(rows,kind=""){
 if(kind!==""&&!JOB_TYPES.includes(kind))throw Error("invalid operation filter");
 return rows.filter(j=>validJob(j)&&(!kind||j.kind===kind));
}
/** Preserve unrelated records; compare the edited job against its saved snapshot. */
export function jobSnapshotMatches(rows,snapshot){
 if(!Array.isArray(rows)||!validJob(snapshot))return false;
 const current=rows.find(j=>j.id===snapshot.id);
 return validJob(current)&&["date","kind","area","fuel","hours","machineId"].every(k=>current[k]===snapshot[k]);
}
export function updateFieldJob(rows,snapshot,patch){
 if(!jobSnapshotMatches(rows,snapshot))throw Error("job changed");
 const next={id:snapshot.id,date:patch.date,kind:patch.kind,area:patch.area,fuel:patch.fuel,hours:patch.hours,...(patch.machineId?{machineId:patch.machineId}:{})};
 if(!validJob(next))throw Error("invalid job");
 return readJobsStrict(JSON.stringify(rows.map(j=>j.id===snapshot.id?next:j)));
}

/** Monthly values use exact validated selected rows, weighted by totals. */
export function monthlyFieldSummary(rows){
 const grouped=new Map();
 for(const j of readJobsStrict(JSON.stringify(rows))){const month=j.date.slice(0,7);if(!grouped.has(month))grouped.set(month,[]);grouped.get(month).push(j)}
 return [...grouped.entries()].sort(([a],[b])=>b.localeCompare(a)).map(([month,jobs])=>{const t=totals(jobs);return {month,count:jobs.length,...t,perHour:t.fuel/t.hours}});
}
export function monthlyFieldCsv(rows){
 return [["month","jobs","worked_area_ha","diesel_l","hours","litres_per_ha","ha_per_hour","litres_per_hour"],...monthlyFieldSummary(rows).map(r=>[r.month,r.count,r.area,r.fuel,r.hours,r.rate,r.capacity,r.perHour])].map(row=>row.map(spreadsheetSafeCell).join(",")).join("\r\n");
}
