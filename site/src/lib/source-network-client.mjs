import {serviceReport} from "./source-network.mjs";
export function mountSourceNetwork(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),form=q("[data-service-form]"),out=q("[data-service-output]"),wrap=q("[data-service-output-wrap]"),button=q("[data-service-copy]"),status=q("[data-service-status]");
 let revision=0;
 const clear=()=>{revision++;out.value="";wrap.hidden=true;button.disabled=true;status.textContent=""};
 form.addEventListener("input",clear);
 form.addEventListener("submit",e=>{
  e.preventDefault();clear();if(!form.reportValidity())return;
  try{out.value=serviceReport(Object.fromEntries(new FormData(form)),c);wrap.hidden=false;button.disabled=false}
  catch{status.textContent=c[32];form.querySelector("input")?.focus()}
 });
 button.onclick=async()=>{
  if(!out.value)return;const ticket=revision;
  try{await navigator.clipboard.writeText(out.value);if(ticket===revision)status.textContent=c[25]}
  catch{if(ticket===revision){out.focus();out.select();status.textContent=c[26]}}
 };
 const download=q("[data-network-export]");
 if(download){download.disabled=false;download.onclick=()=>{
  const url=URL.createObjectURL(new Blob([root.dataset.csv||""],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="tractorvs-technical-source-network.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }}
 form.querySelector("fieldset").disabled=false;
}
