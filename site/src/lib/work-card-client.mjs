import {readJobsStrict,filterJobs,JOB_TYPES} from "./field-log.mjs";
import {MAX_CARD_BYTES,makeWorkCard,parseWorkCard,cardRates,compareCards} from "./work-card.mjs";
export function mountWorkCard(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const host=root.closest("[data-field-log]");if(!host)return;
 const q=s=>root.querySelector(s),c=JSON.parse(root.dataset.copy),f=JSON.parse(root.dataset.fieldCopy),year=host.querySelector("[data-log-year]"),machine=host.querySelector("[data-log-machine-filter]"),kind=q("[data-card-kind]"),download=q("[data-card-download]"),file=q("[data-card-import]"),clear=q("[data-card-clear]"),status=q("[data-card-status]"),comparison=q("[data-card-comparison]"),metrics=q("[data-card-metrics]"),fmt=new Intl.NumberFormat(root.dataset.lang,{maximumFractionDigits:2});
 let own=null,other=null,ticket=0;
 const details=card=>card?[f[16+JOB_TYPES.indexOf(card.kind)],f[8]+": "+card.count,fmt.format(card.area)+" ha",fmt.format(card.fuel)+" L",fmt.format(card.hours)+" h",fmt.format(cardRates(card).fuelPerArea)+" L/ha",fmt.format(cardRates(card).areaPerHour)+" ha/h"].join(" · "):"—";
 function render(){
  try{own=makeWorkCard(filterJobs(readJobsStrict(localStorage.getItem("tractorvs-field-log-v1")),year.value,machine.value),kind.value);kind.disabled=false;file.disabled=false}catch{own=null;kind.disabled=true;file.disabled=true;status.textContent=c[7]}
  download.disabled=!own;clear.disabled=!other;q("[data-card-own]").textContent=c[8]+": "+details(own);q("[data-card-other]").textContent=c[9]+": "+details(other);
  comparison.hidden=true;metrics.replaceChildren();
  if(own&&other){const result=compareCards(own,other);if(!result){status.textContent=c[10];return}comparison.hidden=false;status.textContent="";for(const [key,unit] of [["fuelPerArea","L/ha"],["areaPerHour","ha/h"],["fuelPerHour","L/h"]]){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=unit;dd.textContent=[result.own[key],result.other[key],result.difference[key]].map(v=>fmt.format(v)).join(" / ");metrics.append(dt,dd)}}
 }
 for(const el of [kind,year,machine])el.addEventListener("change",()=>{status.textContent="";queueMicrotask(render)});
 for(const event of ["storage","tractorvs-farm-records-changed","tractorvs-machinery-changed"])window.addEventListener(event,()=>queueMicrotask(render));
 download.onclick=()=>{render();if(!own)return;const a=document.createElement("a"),href=URL.createObjectURL(new Blob([JSON.stringify(own)],{type:"application/json"}));a.href=href;a.download="tractorvs-work-card.json";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)};
 file.onchange=async()=>{const n=++ticket,chosen=file.files?.[0];other=null;render();if(!chosen||chosen.size>MAX_CARD_BYTES){status.textContent=c[7];return}try{const card=parseWorkCard(await chosen.text());if(n!==ticket)return;other=card;status.textContent="";render()}catch{if(n===ticket)status.textContent=c[7]}finally{if(n===ticket)file.value=""}};
 clear.onclick=()=>{ticket++;other=null;file.value="";status.textContent="";render()};
 render();queueMicrotask(render);
}
