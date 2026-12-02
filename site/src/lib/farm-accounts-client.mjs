import {farmAreaInputBounds} from "./farm-area-input.mjs";
import {captureProjectDraft,restoreProjectDraft} from "./project-record-draft.mjs";
import {formatResultCount} from "./committed-search.mjs";
import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {commitLocalRows,retainFilterValues} from "./local-record-write.mjs";
import {ACCOUNTS_KEY,MAX_RECORDS,amountHundredths,validRecord,readRecords,accountSummary,selectAccountRows,accountSnapshotMatches,updateAccountRecord,accountsCSV,accountMonthlySummary,accountMonthlyCsv} from "./farm-accounts.mjs";
import {farmAreaInHectares} from "./farm-cost.mjs";
import {localDate} from "./farm-planner.mjs";
export function mountFarmAccounts(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),forms=[...root.querySelectorAll("form")],controls=[...root.querySelectorAll("fieldset")],status=q("[data-account-status]"),year=q("[data-account-year]"),month=q("[data-account-month]"),typeFilter=q("[data-account-type]"),list=q("[data-account-list]"),summary=q("[data-account-summary]"),download=q("[data-account-export]"),csv=q("[data-account-csv]");
 const monthly=q("[data-account-monthly]"),monthlyExport=q("[data-account-monthly-export]");
 const nf=new Intl.NumberFormat(root.dataset.lang,{maximumFractionDigits:2});
 const fmt=n=>nf.format(n);
 const monthFmt=new Intl.DateTimeFormat(root.dataset.lang,{month:"long",timeZone:"UTC",calendar:"gregory"});
 for(let m=1;m<=12;m++)month.add(new Option(monthFmt.format(new Date(Date.UTC(2020,m-1,1))),String(m).padStart(2,"0")));
 const project=JSON.parse(root.dataset.projectCopy||"{}"),recordCount=q("[data-project-record-count]");
 const showCount=(visible,total)=>{if(recordCount)recordCount.textContent=project.records?formatResultCount(project.records,visible,total,root.dataset.lang):""};
 const clearCount=()=>{if(recordCount)recordCount.textContent=""};
 let rows=[],raw=null,editing=null,draft=null;
 function fail(){rows=[];clearCount();status.textContent=c[24];controls.forEach(x=>x.disabled=true);year.disabled=month.disabled=typeFilter.disabled=download.disabled=csv.disabled=true;filterReset.sync();list.replaceChildren();summary.replaceChildren();renderMonthly([])}
 function load(){try{raw=localStorage.getItem(ACCOUNTS_KEY);rows=readRecords(raw);controls.forEach(x=>x.disabled=false);year.disabled=month.disabled=typeFilter.disabled=false;filterReset.sync();return true}catch{fail();return false}}
 function conflict(){if(load()){render();status.textContent=c[34]}return false}
 function save(next){try{const saved=commitLocalRows(localStorage,ACCOUNTS_KEY,raw,next,readRecords);if(!saved)return conflict();rows=saved.rows;raw=saved.raw;status.textContent="";render();window.dispatchEvent(new Event("tractorvs-farm-records-changed"));return true}catch{fail();return false}}
 function paragraph(s){const p=document.createElement("p");p.textContent=s;summary.append(p)}
 function viewRows(){return selectAccountRows(rows,year.value,month.value,typeFilter.value)}
 function editButtons(){
  for(const form of forms){const active=editing?.type===form.dataset.accountForm;form.querySelector("[data-account-cancel]").hidden=!active;form.querySelector("button[type=submit]").textContent=active?c[32]:c[9]}
 }
 function clearEntry(form){
  const f=form.elements;f.namedItem("label").value="";
  if(form.dataset.accountForm==="cash")f.namedItem("amount").value="";else{f.namedItem("area").value="";f.namedItem("kg").value=""}
 }
 function syncHarvestBounds(form){if(form.dataset.accountForm!=="harvest")return;const f=form.elements,{min,max}=farmAreaInputBounds(f.namedItem("unit").value);f.namedItem("area").min=String(min);f.namedItem("area").max=String(max)}
 function restoreDraft(form){if(!restoreProjectDraft(form,draft)){clearEntry(form);form.elements.namedItem("date").value=localDate()}draft=null;syncHarvestBounds(form);}
 function beginEdit(r){
  if(editing||!load())return;
  if(!accountSnapshotMatches(rows,r)){conflict();return}
  const form=forms.find(f=>f.dataset.accountForm===r.type),f=form.elements;
  const pending=captureProjectDraft(form,r.type==="cash"?["label","date","kind","currency","amount"]:["label","date","unit","area","kg"]);
  if(!pending){status.textContent=project.draftInvalid||c[24];return}
  draft=pending;editing=r;
  f.namedItem("label").value=r.label;f.namedItem("date").value=r.date;
  if(r.type==="cash"){f.namedItem("kind").value=r.kind;f.namedItem("currency").value=r.currency;f.namedItem("amount").value=(r.amount/100).toFixed(2)}
  else{f.namedItem("unit").value="ha";f.namedItem("area").value=String(r.area);f.namedItem("kg").value=String(r.kg)}
  syncHarvestBounds(form);render();status.textContent=project.draftKept||"";f.namedItem("label").focus();
 }
 function renderMonthly(view){
  if(!monthly)return;
  const {cash,harvest}=accountMonthlySummary(view),dateFmt=new Intl.DateTimeFormat(root.dataset.lang,{year:"numeric",month:"long",calendar:"gregory",timeZone:"UTC"});
  const formatMonth=m=>dateFmt.format(new Date(m+"-01T00:00:00Z"));
  const draw=(kind,rows,values)=>{
   const wrap=monthly.querySelector("[data-monthly-"+kind+"]"),body=monthly.querySelector("[data-monthly-"+kind+"-body]");body.replaceChildren();wrap.hidden=!rows.length;
   for(const row of rows){const tr=document.createElement("tr");values(row).forEach((value,i)=>{const el=document.createElement(i===0?"th":"td");if(i===0)el.scope="row";el.textContent=value;tr.append(el)});body.append(tr)}
  };
  draw("cash",cash,v=>[formatMonth(v.month),v.currency,fmt(v.income/100),fmt(v.expense/100),fmt(v.net/100)]);
  draw("harvest",harvest,v=>[formatMonth(v.month),v.crop,fmt(v.area)+" ha",fmt(v.kg)+" kg",fmt(v.yield)+" kg/ha"]);
  monthly.hidden=!cash.length&&!harvest.length;if(monthly.hidden)monthly.open=false;monthlyExport.disabled=monthly.hidden;
 }
 function render(){
  const selected=year.value,years=retainFilterValues(rows.map(r=>r.date.slice(0,4)),/^\d{4}$/.test(selected)&&Number(selected)>=1900&&Number(selected)<=2100?selected:"").sort().reverse();
  year.replaceChildren(new Option(c[26],""));for(const y of years)year.add(new Option(y,y));year.value=years.includes(selected)?selected:"";
  const view=viewRows(),result=accountSummary(view);showCount(view.length,rows.length);summary.replaceChildren();list.replaceChildren();download.disabled=!rows.length;csv.disabled=!view.length;editButtons();renderMonthly(view);
  for(const v of result.cash)paragraph([v.currency,c[15]+": "+fmt(v.income/100),c[16]+": "+fmt(v.expense/100),c[17]+": "+fmt(v.net/100)].join(" · "));
  for(const v of result.harvest)paragraph([v.crop,c[18]+": "+fmt(v.kg)+" kg",c[19]+": "+fmt(v.area)+" ha",c[20]+": "+fmt(v.yield)].join(" · "));
  if(!view.length){const li=document.createElement("li");li.textContent=rows.length&&project.noMatches?project.noMatches:c[23];list.append(li)}
  for(const r of [...view].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))){
   const li=document.createElement("li"),label=document.createElement("span"),edit=document.createElement("button"),remove=document.createElement("button");
   label.textContent=[r.date,r.label,...(r.type==="cash"?[c[r.kind==="income"?3:4],fmt(r.amount/100)+" "+r.currency]:[fmt(r.area)+" ha",fmt(r.kg)+" kg"])].join(" · ");
   edit.type="button";edit.dataset.accountEdit=r.id;edit.textContent=c[32];edit.disabled=!!editing;edit.setAttribute("aria-label",c[32]+" "+label.textContent);edit.onclick=()=>beginEdit(r);
   remove.type="button";remove.dataset.accountDelete=r.id;remove.textContent=c[21];remove.disabled=editing?.id===r.id;remove.setAttribute("aria-label",c[21]+" "+label.textContent);
   remove.onclick=()=>{if(!window.confirm(c[22])||!load())return;if(!accountSnapshotMatches(rows,r)){conflict();return}if(save(rows.filter(x=>x.id!==r.id))){status.textContent=project.deleted||"";year.focus()}};
   li.append(label,edit,remove);list.append(li);
  }
 }
 for(const form of forms){
  const f=form.elements;f.namedItem("date").value=localDate();syncHarvestBounds(form);
  if(form.dataset.accountForm==="harvest"){for(const event of ["change","input"])f.namedItem("unit").addEventListener(event,()=>syncHarvestBounds(form));}
  form.querySelector("[data-account-cancel]").onclick=()=>{if(editing?.type!==form.dataset.accountForm)return;editing=null;restoreDraft(form);if(load()){status.textContent="";render();f.namedItem("label").focus()}};
  form.addEventListener("submit",e=>{
   e.preventDefault();if(!form.reportValidity()||!load())return;
   const type=form.dataset.accountForm,snapshot=editing?.type===type?editing:null;
   if(snapshot&&!accountSnapshotMatches(rows,snapshot)){conflict();return}
   if(!snapshot&&rows.length>=MAX_RECORDS){status.textContent=c[31];return}
   let record,next;
   try{
    const base={type,id:snapshot?.id??crypto.randomUUID(),date:f.namedItem("date").value,label:f.namedItem("label").value.trim()};
    record=type==="cash"?{...base,kind:f.namedItem("kind").value,currency:f.namedItem("currency").value,amount:amountHundredths(f.namedItem("amount").value)}:{...base,area:farmAreaInHectares(f.namedItem("area").valueAsNumber,f.namedItem("unit").value),kg:f.namedItem("kg").valueAsNumber};
    if(!validRecord(record))throw Error("invalid record");
    next=snapshot?updateAccountRecord(rows,snapshot,record):[...rows,record];
   }catch{status.textContent=c[24];return}
   if(save(next)){if(snapshot){editing=null;restoreDraft(form)}else clearEntry(form);render();status.textContent=project.saved||"";f.namedItem("label").focus()}
  });
 }
 for(const el of [year,month,typeFilter])el.addEventListener("change",render);
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[year,month,typeFilter],render);
 function exportFile(content,mime,name){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 download.addEventListener("click",()=>{if(!load())return;render();if(rows.length)exportFile(JSON.stringify({version:1,records:rows},null,2),"application/json","tractorvs-farm-accounts.json")});
 csv.addEventListener("click",()=>{if(!load())return;render();const view=viewRows();if(view.length)exportFile("\uFEFF"+accountsCSV(view),"text/csv;charset=utf-8","tractorvs-farm-accounts-view.csv")});
 if(monthlyExport)monthlyExport.onclick=()=>{if(!load())return;render();const view=viewRows();if(view.length)exportFile("\uFEFF"+accountMonthlyCsv(view),"text/csv;charset=utf-8","tractorvs-farm-accounts-monthly.csv")};
 function refresh(){if(load()){render();status.textContent=editing&&!accountSnapshotMatches(rows,editing)?c[34]:""}}
 window.addEventListener("storage",e=>{if(e.key===ACCOUNTS_KEY||e.key===null)refresh()});
 window.addEventListener("tractorvs-farm-records-changed",refresh);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
 if(load())render();
}
