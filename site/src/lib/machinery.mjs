export const GARAGE_KEY="tractorvs-machinery-v1";
export const MAX_MACHINES=100;
export const validMeter=n=>Number.isFinite(n)&&n>=0&&n<=1000000;
export function validMachine(m){
 return !!m&&typeof m.id==="string"&&/^[a-z0-9-]{1,80}$/i.test(m.id)&&typeof m.name==="string"&&m.name===m.name.trim()&&m.name.length>0&&m.name.length<=120&&!/[\u0000-\u001f\u007f]/.test(m.name)&&validMeter(m.meter)&&(m.target===null||validMeter(m.target));
}
export function readMachines(raw){
 if(raw===null)return [];
 if(typeof raw!=="string"||raw.length>100000)throw Error("invalid storage");
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows)||rows.length>MAX_MACHINES||!rows.every(validMachine)||new Set(rows.map(m=>m.id)).size!==rows.length)throw Error("invalid storage");
 return rows.map(({id,name,meter,target})=>({id,name,meter,target}));
}
export function serviceRemaining(m){
 if(!validMachine(m))throw Error("invalid machine");
 return m.target===null?null:m.target-m.meter;
}
export function replaceMachine(rows,m){
 if(!validMachine(m))throw Error("invalid machine");
 if(rows.some(x=>x.id===m.id))return rows.map(x=>x.id===m.id?m:x);
 if(rows.length>=MAX_MACHINES)throw Error("limit");
 return [...rows,m];
}
