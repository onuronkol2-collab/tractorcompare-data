import {mountProjectReportPreview} from "./project-report-preview.mjs";
import {farmEstimate,farmEstimateReport} from "./farm-estimates.mjs";
import {downloadLocalText} from "./local-text-download.mjs";
export function mountEstimates(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),fmt=new Intl.NumberFormat(root.dataset.locale,{maximumSignificantDigits:8});
 for(const form of root.querySelectorAll("form[data-estimate]")){
  const outputs=[...form.querySelectorAll("[data-estimate-result]")],error=form.querySelector("[data-estimate-error]"),download=form.querySelector("[data-estimate-download]");
  const values=()=>Object.fromEntries([...form.querySelectorAll("input")].map(el=>[el.name,el.valueAsNumber]));
  let snapshot=null,report="";
  const current=()=>!!report&&form.checkValidity()&&JSON.stringify(values())===snapshot;
  const preview=mountProjectReportPreview(form,()=>{if(current())return true;clear();return false});
  const clear=()=>{snapshot=null;report="";preview.clear();download.disabled=true;for(const el of outputs)el.textContent="—";error.textContent=""};
  for(const event of ["input","change","reset"])form.addEventListener(event,clear);
  form.addEventListener("invalid",clear,true);
  form.addEventListener("submit",e=>{
   e.preventDefault();clear();if(!form.reportValidity())return;
   try{const x=values(),result=farmEstimate(form.dataset.estimate,x);report=farmEstimateReport(form.dataset.estimate,x,c,v=>fmt.format(v));snapshot=JSON.stringify(x);outputs.forEach((el,i)=>el.textContent=fmt.format(result[i]));download.disabled=false;preview.show(report)}
   catch{clear();error.textContent=root.dataset.invalid}
  });
  download.onclick=()=>{
   if(!current()){clear();return}
   try{downloadLocalText("tractorvs-"+form.dataset.estimate+".txt",report)}catch{error.textContent=c[36];preview.reveal()}
  };
  form.querySelector("fieldset").disabled=false;
 }
}
