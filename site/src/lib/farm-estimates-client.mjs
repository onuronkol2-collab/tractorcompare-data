import {farmEstimate} from "./farm-estimates.mjs";
export function mountEstimates(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const fmt=new Intl.NumberFormat(root.dataset.locale,{maximumSignificantDigits:8});
 for(const form of root.querySelectorAll("form[data-estimate]")){
  const outputs=[...form.querySelectorAll("[data-estimate-result]")],error=form.querySelector("[data-estimate-error]");
  const clear=()=>{for(const el of outputs)el.textContent="—";error.textContent=""};
  form.addEventListener("input",clear);
  form.addEventListener("submit",e=>{
   e.preventDefault();clear();if(!form.reportValidity())return;
   try{const x=Object.fromEntries([...form.querySelectorAll("input")].map(el=>[el.name,el.valueAsNumber]));const result=farmEstimate(form.dataset.estimate,x);outputs.forEach((el,i)=>el.textContent=fmt.format(result[i]))}
   catch{error.textContent=root.dataset.invalid}
  });
  form.querySelector("fieldset").disabled=false;
 }
}
