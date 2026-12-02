import {mountProjectReportPreview} from "./project-report-preview.mjs";
import {ESTIMATE_TOOLS,farmEstimate,farmEstimateReport,farmEstimateScenario,farmEstimateScenarioReport} from "./farm-estimates.mjs";
import {downloadLocalText} from "./local-text-download.mjs";
export function mountEstimates(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),p=JSON.parse(root.dataset.contentCopy||"{}"),fmt=new Intl.NumberFormat(root.dataset.locale,{maximumSignificantDigits:8});
 for(const form of root.querySelectorAll("form[data-estimate]")){
  const outputs=[...form.querySelectorAll("[data-estimate-result]")],error=form.querySelector("[data-estimate-error]"),download=form.querySelector("[data-estimate-download]");
  const kind=form.dataset.estimate,alternative=form.querySelector("[data-estimate-scenario]"),comparison=form.querySelector("[data-estimate-scenario-results]"),scenarioOutputs=[...form.querySelectorAll("[data-estimate-scenario-result]")];
  const values=()=>Object.fromEntries(ESTIMATE_TOOLS[kind].fields.map(([name])=>[name,form.elements.namedItem(name).valueAsNumber]));
  const state=()=>JSON.stringify([values(),alternative?.value??""]);
  let snapshot=null,report="";
  const current=()=>!!report&&form.checkValidity()&&state()===snapshot;
  const preview=mountProjectReportPreview(form,()=>{if(current())return true;clear();return false});
  const clear=()=>{snapshot=null;report="";preview.clear();download.disabled=true;for(const el of [...outputs,...scenarioOutputs])el.textContent="—";if(comparison)comparison.hidden=true;error.textContent=""};
  for(const event of ["input","change","reset"])form.addEventListener(event,clear);
  form.addEventListener("invalid",clear,true);
  form.addEventListener("submit",e=>{
   e.preventDefault();clear();if(!form.reportValidity())return;
   try{
    const x=values(),result=farmEstimate(kind,x),hasAlternative=!!alternative&&alternative.value!=="";
    const scenario=hasAlternative?farmEstimateScenario(kind,x,alternative.valueAsNumber):null;
    outputs.forEach((el,i)=>el.textContent=fmt.format(result[i]));
    if(comparison&&scenario){for(const el of scenarioOutputs){const [key,index]=el.dataset.estimateScenarioResult.split(":");el.textContent=fmt.format(scenario[key][Number(index)])}comparison.hidden=false}
    try{report=scenario?farmEstimateScenarioReport(kind,x,alternative.valueAsNumber,c,p,v=>fmt.format(v)):farmEstimateReport(kind,x,c,v=>fmt.format(v));snapshot=state();download.disabled=false;preview.show(report)}
    catch{report="";snapshot=null;download.disabled=true;preview.clear();error.textContent=p.reportUnavailable||c[36]}
   }
   catch{clear();error.textContent=root.dataset.invalid}
  });
  download.onclick=()=>{
   if(!current()){clear();return}
   try{downloadLocalText("tractorvs-"+form.dataset.estimate+".txt",report)}catch{error.textContent=c[36];preview.reveal()}
  };
  form.querySelector("fieldset").disabled=false;
 }
}
