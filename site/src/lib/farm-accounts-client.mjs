import {ACCOUNTS_KEY,MAX_RECORDS,amountHundredths,validRecord,readRecords,accountSummary} from "./farm-accounts.mjs";
import {farmAreaInHectares} from "./farm-cost.mjs";
import {localDate} from "./farm-planner.mjs";
export function mountFarmAccounts(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),forms=[...root.querySelectorAll("form")],controls=[...root.querySelectorAll("fieldset")],status=q("[data-account-status]"),year=q("[data-account-year]"),list=q("[data-account-list]"),summary=q("[data-account-summary]"),download=q("[data-account-export]");
 const nf=new Intl.NumberFormat(root.dataset.lang,{maximumFractionDigits:2});
 const fmt=n=>nf.format(n);
 let rows=[];
 function fail(){rows=[];status.textContent=c[24];controls.forEach(x=>x.disabled=true);year.disabled=download.disabled=true;list.replaceChildren();summary.replaceChildren()}
 function load(){try{rows=readRecords(localStorage.getItem(ACCOUNTS_KEY));controls.forEach(x=>x.disabled=false);year.disabled=false;return true}catch{fail();return false}}
 function save(next){try{localStorage.setItem(ACCOUNTS_KEY,JSON.stringify(next));rows=next;status.textContent="";render();window.dispatchEvent(new Event("tractorvs-farm-records-changed"));return true}catch{fail();return false}}
 function paragraph(s){const p=document.createElement("p");p.textContent=s;summary.append(p)}
 function render(){
  const selected=year.value,years=[...new Set(rows.map(r=>r.date.slice(0,4)))].sort().reverse();
  year.replaceChildren(new Option(c[26],""));for(const y of years)year.add(new Option(y,y));year.value=years.includes(selected)?selected:"";
  const view=rows.filter(r=>!year.value||r.date.slice(0,4)===year.value);
  const result=accountSummary(view);summary.replaceChildren();list.replaceChildren();download.disabled=!rows.length;
  for(const v of result.cash)paragraph([v.currency,c[15]+": "+fmt(v.income/100),c[16]+": "+fmt(v.expense/100),c[17]+": "+fmt(v.net/100)].join(" · "));
  for(const v of result.harvest)paragraph([v.crop,c[18]+": "+fmt(v.kg)+" kg",c[19]+": "+fmt(v.area)+" ha",c[20]+": "+fmt(v.yield)].join(" · "));
  if(!view.length){const li=document.createElement("li");li.textContent=c[23];list.append(li)}
  for(const r of [...view].sort((a,b)=>b.date.localeCompare(a.date))){
   const li=document.createElement("li"),label=document.createElement("span"),remove=document.createElement("button");
   label.textContent=[r.date,r.label,...(r.type==="cash"?[c[r.kind==="income"?3:4],fmt(r.amount/100)+" "+r.currency]:[fmt(r.area)+" ha",fmt(r.kg)+" kg"])].join(" · ");
   remove.type="button";remove.textContent=c[21];remove.setAttribute("aria-label",c[21]+" "+label.textContent);
   remove.onclick=()=>{if(window.confirm(c[22])&&load()&&save(rows.filter(x=>x.id!==r.id)))year.focus()};
   li.append(label,remove);list.append(li);
  }
 }
 for(const form of forms){
  const f=form.elements;f.namedItem("date").value=localDate();
  form.addEventListener("submit",e=>{
   e.preventDefault();if(!form.reportValidity()||!load())return;
   if(rows.length>=MAX_RECORDS){status.textContent=c[31];return}
   const type=form.dataset.accountForm,base={type,id:crypto.randomUUID(),date:f.namedItem("date").value,label:f.namedItem("label").value.trim()};
   let record;
   try{record=type==="cash"?{...base,kind:f.namedItem("kind").value,currency:f.namedItem("currency").value,amount:amountHundredths(f.namedItem("amount").value)}:{...base,area:farmAreaInHectares(f.namedItem("area").valueAsNumber,f.namedItem("unit").value),kg:f.namedItem("kg").valueAsNumber}}catch{status.textContent=c[24];return}
   if(!validRecord(record)){status.textContent=c[24];return}
   if(save([...rows,record])){f.namedItem("label").value="";if(type==="cash")f.namedItem("amount").value="";else{f.namedItem("area").value="";f.namedItem("kg").value=""}f.namedItem("label").focus()}
  });
 }
 year.addEventListener("change",render);
 download.addEventListener("click",()=>{if(!load()||!rows.length)return;const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,records:rows},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="tractorvs-farm-accounts.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 window.addEventListener("storage",e=>{if(e.key===ACCOUNTS_KEY||e.key===null){if(load()){status.textContent="";render()}}});
 if(load())render();
}
