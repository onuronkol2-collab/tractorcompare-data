import {readJobsStrict,filterJobs,JOB_TYPES} from "./field-log.mjs";
import {MAX_CARD_BYTES,makeWorkCard,parseWorkCard,cardRates,compareCards,cardRelativeDifferences} from "./work-card.mjs";
export function mountWorkCard(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const host=root.closest("[data-field-log]");if(!host)return;
 const q=s=>root.querySelector(s),c=JSON.parse(root.dataset.copy),f=JSON.parse(root.dataset.fieldCopy),year=host.querySelector("[data-log-year]"),machine=host.querySelector("[data-log-machine-filter]"),kind=q("[data-card-kind]"),download=q("[data-card-download]"),file=q("[data-card-import]"),clear=q("[data-card-clear]"),status=q("[data-card-status]"),comparison=q("[data-card-comparison]"),metrics=q("[data-card-metrics]"),fmt=new Intl.NumberFormat(root.dataset.lang,{maximumFractionDigits:2});
 const operation=host.querySelector("[data-log-operation-filter]"),pct=new Intl.NumberFormat(root.dataset.lang,{style:"percent",maximumFractionDigits:1});
 let own=null,other=null,ticket=0,pending=false,importError=false;
 const signed=(value,formatter)=>value>0?"+"+formatter.format(value):formatter.format(Object.is(value,-0)?0:value);
 const details=card=>card?[f[16+JOB_TYPES.indexOf(card.kind)],f[8]+": "+card.count,fmt.format(card.area)+" ha",fmt.format(card.fuel)+" L",fmt.format(card.hours)+" h",fmt.format(cardRates(card).fuelPerArea)+" L/ha",fmt.format(cardRates(card).areaPerHour)+" ha/h"].join(" · "):"—";
 function render(){
  let unavailable=false;
  const activeOperation=operation?.value||"";
  if(activeOperation)kind.value=activeOperation;
  try{own=makeWorkCard(filterJobs(readJobsStrict(localStorage.getItem("tractorvs-field-log-v1")),year.value,machine.value),kind.value);kind.disabled=!!activeOperation;file.disabled=false}catch{own=null;kind.disabled=true;file.disabled=true;unavailable=true}
  download.disabled=!own;clear.disabled=!other&&!pending&&!importError;
  q("[data-card-own]").textContent=c[8]+": "+details(own);q("[data-card-other]").textContent=c[9]+": "+details(other);
  comparison.hidden=true;metrics.replaceChildren();
  status.textContent=unavailable||importError?c[7]:pending?c[17]:other&&!own?c[18]:"";
  if(own&&other&&!unavailable&&!importError&&!pending){
   const result=compareCards(own,other);if(!result){status.textContent=c[10];return}
   comparison.hidden=false;const relative=cardRelativeDifferences(own,other);
   for(const [key,unit] of [["fuelPerArea","L/ha"],["areaPerHour","ha/h"],["fuelPerHour","L/h"]]){
    const row=document.createElement("tr"),th=document.createElement("th");th.scope="row";th.textContent=unit;row.append(th);
    for(const value of [fmt.format(result.own[key]),fmt.format(result.other[key]),signed(result.difference[key],fmt),relative[key]===null?"—":signed(relative[key],pct)]){
     const td=document.createElement("td");td.textContent=value;row.append(td);
    }
    metrics.append(row);
   }
  }
 }
 for(const el of [kind,year,machine,operation].filter(Boolean))el.addEventListener("change",()=>queueMicrotask(render));
 window.addEventListener("storage",event=>{if(event.key===null||event.key==="tractorvs-field-log-v1"||event.key==="tractorvs-machinery-v1")queueMicrotask(render)});
 for(const event of ["tractorvs-farm-records-changed","tractorvs-machinery-changed"])window.addEventListener(event,()=>queueMicrotask(render));
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)queueMicrotask(render)});
 download.onclick=()=>{render();if(!own)return;try{const a=document.createElement("a"),href=URL.createObjectURL(new Blob([JSON.stringify(own)],{type:"application/json"}));a.href=href;a.download="tractorvs-work-card.json";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)}catch{status.textContent=c[7]}};
 file.onchange=async()=>{
  const chosen=file.files?.[0];if(!chosen)return;
  const n=++ticket;other=null;pending=true;importError=false;render();
  try{
   if(chosen.size>MAX_CARD_BYTES)throw Error("invalid file");
   const card=parseWorkCard(await chosen.text());if(n!==ticket)return;
   other=card;
  }catch{if(n===ticket)importError=true}
  finally{if(n===ticket){pending=false;file.value="";render()}}
 };
 clear.onclick=()=>{ticket++;pending=importError=false;other=null;file.value="";render()};

 render();queueMicrotask(render);
}
