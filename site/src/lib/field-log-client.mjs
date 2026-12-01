import {MAX_JOBS,JOB_TYPES,validJob,readJobs,totals,csv,seasonYears,seasonJobs,operationTotals} from "./field-log.mjs";
export function mountFieldLog(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),lang=root.dataset.lang,key="tractorvs-field-log-v1";
 const q=s=>root.querySelector(s),form=q("[data-log-form]"),fields=form.elements,status=q("[data-log-status]"),list=q("[data-log-list]"),summary=q("[data-log-totals]"),download=q("[data-log-export]");
 let jobs=[];
 const year=q("[data-log-year]"),operations=q("[data-log-operations]");
 const load=()=>{try{jobs=readJobs(localStorage.getItem(key));return true}catch{status.textContent=c[13];return false}};
 const format=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
 const fmt=(n,u)=>n===null?"—":format.format(n)+" "+u;
 const save=next=>{try{localStorage.setItem(key,JSON.stringify(next));jobs=next;status.textContent="";render();return true}catch{status.textContent=c[13];return false}};
 const today=new Date();fields.date.value=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 function render(){
  const selected=year.value,years=seasonYears(jobs);
  year.replaceChildren(new Option(c[25],""));
  for(const y of years)year.add(new Option(y,y));
  year.value=years.includes(selected)?selected:"";
  const visible=seasonJobs(jobs,year.value);
  const t=totals(visible);summary.replaceChildren();
  operations.replaceChildren();
  for(const op of operationTotals(visible)){
   const li=document.createElement("li");
   li.textContent=[c[16+JOB_TYPES.indexOf(op.kind)],c[8]+": "+op.count,fmt(op.area,"ha"),fmt(op.fuel,"L"),fmt(op.hours,"h"),fmt(op.rate,"L/ha"),fmt(op.capacity,"ha/h")].join(" · ");
   operations.append(li);
  }
  for(const [label,value] of [[c[20],fmt(t.area,"ha")],[c[21],fmt(t.fuel,"L")],[c[22],fmt(t.hours,"h")],[c[9],fmt(t.rate,"L/ha")],[c[10],fmt(t.capacity,"ha/h")]]){
   const box=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=label;dd.textContent=value;box.append(dt,dd);summary.append(box);
  }
  list.replaceChildren();download.disabled=!visible.length;
  if(!visible.length){const li=document.createElement("li");li.textContent=c[12];list.append(li)}
  for(const j of [...visible].sort((a,b)=>b.date.localeCompare(a.date))){
   const li=document.createElement("li"),span=document.createElement("span"),btn=document.createElement("button");
   span.textContent=[j.date,c[16+JOB_TYPES.indexOf(j.kind)],fmt(j.area,"ha"),fmt(j.fuel,"L"),fmt(j.hours,"h"),fmt(j.fuel/j.area,"L/ha")].join(" · ");
   btn.type="button";btn.textContent=c[7];btn.setAttribute("aria-label",c[7]+" "+span.textContent);btn.onclick=()=>{if(load()&&save(jobs.filter(x=>x.id!==j.id)))fields.area.focus()};
   li.append(span,btn);list.append(li);
  }
 }
 form.addEventListener("submit",e=>{
  e.preventDefault();if(!form.reportValidity()||!load())return;
  if(jobs.length>=MAX_JOBS){status.textContent=c[23];return}
  const j={id:crypto.randomUUID(),date:fields.date.value,kind:fields.kind.value,area:fields.area.valueAsNumber,fuel:fields.fuel.valueAsNumber,hours:fields.hours.valueAsNumber};
  if(!validJob(j))return;
  if(save([...jobs,j])){fields.area.value="";fields.fuel.value="";fields.hours.value="";status.textContent=c[8]+": "+jobs.length;fields.area.focus()}
 });
 year.addEventListener("change",render);
 download.addEventListener("click",()=>{if(!load())return;const visible=seasonJobs(jobs,year.value);if(!visible.length)return;const url=URL.createObjectURL(new Blob([csv(visible)],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="tractorvs-field-log.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 window.addEventListener("storage",e=>{if(e.key===key||e.key===null){load();render()}});
 load();render();q("[data-log-ready]").disabled=false;
}
