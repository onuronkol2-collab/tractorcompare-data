import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {serviceReport,filterNetworkRows,networkCsv} from "./source-network.mjs";
import {bindCommittedSearch} from "./committed-search.mjs";
import {downloadLocalText} from "./local-text-download.mjs";
export function mountSourceNetwork(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),form=q("[data-service-form]"),out=q("[data-service-output]"),wrap=q("[data-service-output-wrap]"),button=q("[data-service-copy]"),saveReport=q("[data-service-download]"),status=q("[data-service-status]");
 const p=JSON.parse(root.dataset.contentCopy||"{}");
 let revision=0,snapshot=null;
 const values=()=>Object.fromEntries(new FormData(form));
 const clear=()=>{revision++;snapshot=null;out.value="";wrap.hidden=true;button.disabled=saveReport.disabled=true;status.textContent=""};
 for(const event of ["input","change","reset"])form.addEventListener(event,clear);
 form.addEventListener("invalid",clear,true);
 form.addEventListener("submit",e=>{
  e.preventDefault();clear();if(!form.reportValidity())return;
  try{const input=values();out.value=serviceReport(input,c,p);snapshot=JSON.stringify(input);wrap.hidden=false;button.disabled=saveReport.disabled=false}
  catch{status.textContent=c[32];form.querySelector("input")?.focus()}
 });
 const current=()=>{if(!out.value||snapshot!==JSON.stringify(values())||!form.checkValidity()){clear();return false}return true};
 button.onclick=async()=>{
  if(!current())return;const ticket=++revision;
  try{await navigator.clipboard.writeText(out.value);if(ticket===revision&&current())status.textContent=c[25]}
  catch{if(ticket===revision&&current()){out.focus();out.select();status.textContent=c[26]}}
 };
 saveReport.onclick=()=>{if(!current())return;revision++;try{downloadLocalText("tractorvs-service-report.txt",out.value);status.textContent=""}catch{status.textContent=c[42]}};
 const download=q("[data-network-export]");
 if(download){
  const input=q("[data-network-query]"),kind=q("[data-network-kind]"),sort=q("[data-network-sort]"),body=q("[data-network-body]"),message=q("[data-network-status]"),filtered=q("[data-network-filtered-export]"),fmt=new Intl.NumberFormat(root.dataset.locale);
  const rows=[...body.querySelectorAll("tr[data-network-domain]")].map(el=>({el,domain:el.dataset.networkDomain,models:Number(el.dataset.models),linked:Number(el.dataset.linked),manufacturer:Number(el.dataset.manufacturer),independent:Number(el.dataset.independent)}));
  let selected=[];
  const render=()=>{
   try{selected=filterNetworkRows(rows,kind.value,binding.value(),sort.value)}catch{selected=[]}
   body.replaceChildren(...selected.map(r=>r.el));
   message.textContent=selected.length?c[38]+": "+fmt.format(selected.length):c[39];filtered.disabled=!selected.length;
  };
  const binding=bindCommittedSearch(input,render);
  const exportCsv=(content,name)=>{const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8"}));try{const a=document.createElement("a");a.href=url;a.download=name;a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}};
  for(const el of [download,input,kind,sort])el.disabled=false;
  kind.addEventListener("change",render);sort.addEventListener("change",render);
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[kind,sort,input],render,{binding,defaults:["","models",""]});
  download.onclick=()=>exportCsv(root.dataset.csv||"","tractorvs-technical-source-network.csv");
  filtered.onclick=()=>{render();if(selected.length)exportCsv(networkCsv(selected),"tractorvs-technical-source-network-filtered.csv")};
  render();
 }
 form.querySelector("fieldset").disabled=false;
}
