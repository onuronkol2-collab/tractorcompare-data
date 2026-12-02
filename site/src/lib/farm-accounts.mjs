import {validDate} from "./farm-planner.mjs";
import {spreadsheetSafeCell} from "./spreadsheet-safe-cell.mjs";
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

/** Filters apply to the same normalized rows used by the summary and CSV. */
export function selectAccountRows(rows,year="",month="",type=""){
 if(typeof year!=="string"||year!==""&&(!/^\d{4}$/.test(year)||Number(year)<1900||Number(year)>2100)||typeof month!=="string"||month!==""&&!/^(0[1-9]|1[0-2])$/.test(month)||!["","cash","harvest"].includes(type))throw Error("invalid account filter");
 return rows.filter(r=>validRecord(r)&&(!year||r.date.slice(0,4)===year)&&(!month||r.date.slice(5,7)===month)&&(!type||r.type===type));
}
export function accountSnapshotMatches(rows,snapshot){
 if(!Array.isArray(rows)||!validRecord(snapshot))return false;
 const found=rows.find(r=>r.id===snapshot.id);
 if(!validRecord(found)||found.type!==snapshot.type||found.date!==snapshot.date||found.label!==snapshot.label)return false;
 return found.type==="cash"?found.kind===snapshot.kind&&found.currency===snapshot.currency&&found.amount===snapshot.amount:found.area===snapshot.area&&found.kg===snapshot.kg;
}
export function updateAccountRecord(rows,snapshot,record){
 if(!accountSnapshotMatches(rows,snapshot))throw Error("record changed");
 if(!validRecord(record)||record.id!==snapshot.id||record.type!==snapshot.type)throw Error("invalid update");
 return readRecords(JSON.stringify(rows.map(r=>r.id===snapshot.id?record:r)));
}
export function accountsCSV(rows){
 const normalized=readRecords(JSON.stringify(rows));
 const header=["date","type","description_or_crop","cash_kind","currency","cash_amount_hundredths","harvest_area_ha","harvest_weight_kg"];
 const lines=normalized.map(r=>[r.date,r.type,r.label,r.type==="cash"?r.kind:"",r.type==="cash"?r.currency:"",r.type==="cash"?r.amount:"",r.type==="harvest"?r.area:"",r.type==="harvest"?r.kg:""].map(spreadsheetSafeCell).join(","));
 return [header.map(spreadsheetSafeCell).join(","),...lines].join("\r\n");
}

/** Monthly breakdown of the exact already-filtered records; no currency conversion
 * or fabricated empty months. Cash amounts stay in integer hundredths. */
export function accountMonthlySummary(rows){
 const groups=new Map();
 for(const row of readRecords(JSON.stringify(rows))){const month=row.date.slice(0,7);if(!groups.has(month))groups.set(month,[]);groups.get(month).push(row)}
 const cash=[],harvest=[];
 for(const [month,records] of [...groups].sort(([a],[b])=>b.localeCompare(a))){
  const summary=accountSummary(records);
  for(const v of summary.cash.sort((a,b)=>a.currency.localeCompare(b.currency)))cash.push({month,...v});
  for(const v of summary.harvest.sort((a,b)=>a.crop.localeCompare(b.crop)))harvest.push({month,...v});
 }
 return {cash,harvest};
}
export function accountMonthlyCsv(rows){
 const {cash,harvest}=accountMonthlySummary(rows);
 const header=["month","type","currency","crop","income_hundredths","expense_hundredths","net_hundredths","harvest_area_ha","harvest_weight_kg","yield_kg_per_ha"];
 return [header,...cash.map(v=>[v.month,"cash",v.currency,"",v.income,v.expense,v.net,"","",""]),...harvest.map(v=>[v.month,"harvest","",v.crop,"","","",v.area,v.kg,v.yield])].map(row=>row.map(spreadsheetSafeCell).join(",")).join("\r\n");
}
