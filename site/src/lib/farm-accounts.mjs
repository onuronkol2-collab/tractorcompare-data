import {validDate} from "./farm-planner.mjs";
export const ACCOUNTS_KEY="tractorvs-farm-accounts-v1";
export const MAX_RECORDS=500;
export const CURRENCIES=["TRY","USD","EUR","GBP","CNY","INR","BRL","RUB","JPY","CAD","AUD","MXN","ARS","ZAR","PLN","UAH","NZD","CHF"];
const textOk=s=>typeof s==="string"&&s.trim()===s&&s.length>0&&s.length<=120&&!/[\u0000-\u001f\u007f]/.test(s);
export function amountHundredths(raw){
 if(typeof raw!=="string"||!/^(?:\d{1,9}(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw))return null;
 const [whole,fraction=""]=raw.split(".");
 const n=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 return n>0?n:null;
}
export function validRecord(r){
 if(!r||typeof r.id!=="string"||!/^[a-z0-9-]{1,80}$/i.test(r.id)||!validDate(r.date)||!textOk(r.label))return false;
 if(r.type==="cash")return ["income","expense"].includes(r.kind)&&CURRENCIES.includes(r.currency)&&Number.isSafeInteger(r.amount)&&r.amount>0&&r.amount<=99999999999;
 return r.type==="harvest"&&Number.isFinite(r.area)&&r.area>=0.0001&&r.area<=1000000&&Number.isFinite(r.kg)&&r.kg>=0&&r.kg<=1e9;
}
export function readRecords(raw){
 if(raw===null)return [];
 if(typeof raw!=="string"||raw.length>1000000)throw Error("invalid records");
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows)||rows.length>MAX_RECORDS||!rows.every(validRecord)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("invalid records");
 return rows.map(r=>r.type==="cash"?{id:r.id,type:r.type,date:r.date,label:r.label,kind:r.kind,currency:r.currency,amount:r.amount}:{id:r.id,type:r.type,date:r.date,label:r.label,area:r.area,kg:r.kg});
}
export function accountSummary(rows,year=""){
 const cash=new Map(),harvest=new Map();
 for(const r of rows){
  if(!validRecord(r)||year&&r.date.slice(0,4)!==year)continue;
  if(r.type==="cash"){const v=cash.get(r.currency)||{currency:r.currency,income:0,expense:0};v[r.kind]+=r.amount;cash.set(r.currency,v)}
  else{const v=harvest.get(r.label)||{crop:r.label,area:0,kg:0};v.area+=r.area;v.kg+=r.kg;harvest.set(r.label,v)}
 }
 return {cash:[...cash.values()].map(v=>({...v,net:v.income-v.expense})),harvest:[...harvest.values()].map(v=>({...v,yield:v.kg/v.area}))};
}
