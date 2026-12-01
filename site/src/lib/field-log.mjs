export const MAX_JOBS=500;
export const JOB_TYPES=["plough","harrow","seed","other"];
export function validJob(j){
 if(!j||typeof j!=="object"||typeof j.id!=="string"||!/^[a-z0-9-]{1,80}$/i.test(j.id)||!JOB_TYPES.includes(j.kind)||typeof j.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(j.date))return false;
 const d=new Date(j.date+"T00:00:00Z");
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===j.date&&j.date>="1900-01-01"&&j.date<="2100-12-31"&&Number.isFinite(j.area)&&j.area>=0.001&&j.area<=100000&&Number.isFinite(j.fuel)&&j.fuel>=0&&j.fuel<=1000000&&Number.isFinite(j.hours)&&j.hours>=0.01&&j.hours<=10000;
}
export function readJobs(raw){
 try{const parsed=JSON.parse(raw);if(!Array.isArray(parsed))return [];const seen=new Set();return parsed.slice(0,MAX_JOBS).filter(j=>validJob(j)&&!seen.has(j.id)&&seen.add(j.id)).map(({id,date,kind,area,fuel,hours})=>({id,date,kind,area,fuel,hours}));}catch{return []}
}
export function totals(rows){
 const sum=rows.reduce((a,j)=>({area:a.area+j.area,fuel:a.fuel+j.fuel,hours:a.hours+j.hours}),{area:0,fuel:0,hours:0});
 return {...sum,rate:sum.area?sum.fuel/sum.area:null,capacity:sum.hours?sum.area/sum.hours:null};
}
export function csv(rows){
 return ["date,operation,area_ha,diesel_l,hours",...rows.filter(validJob).map(j=>[j.date,j.kind,j.area,j.fuel,j.hours].join(","))].join("\r\n");
}

/** Calendar-year grouping uses recorded dates, not current device time. */
export function seasonYears(rows){
 return [...new Set(rows.filter(validJob).map(j=>j.date.slice(0,4)))].sort().reverse();
}
export function seasonJobs(rows,year){
 return rows.filter(j=>validJob(j)&&(!year||j.date.slice(0,4)===year));
}
export function operationTotals(rows){
 return JOB_TYPES.map(kind=>({kind,...totals(rows.filter(j=>validJob(j)&&j.kind===kind)),count:rows.filter(j=>validJob(j)&&j.kind===kind).length})).filter(x=>x.count>0);
}
