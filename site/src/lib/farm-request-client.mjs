import {requestDraft} from "./farm-request.mjs";
export function mountFarmRequest(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),form=q("form"),out=q("[data-request-output]"),wrap=q("[data-request-wrap]"),button=q("[data-request-copy]"),status=q("[data-request-status]");
 let revision=0;
 const clear=()=>{revision++;out.value="";wrap.hidden=true;button.disabled=true;status.textContent=""};
 form.addEventListener("input",clear);
 form.addEventListener("submit",e=>{e.preventDefault();clear();if(!form.reportValidity())return;try{out.value=requestDraft(Object.fromEntries(new FormData(form)),c);wrap.hidden=false;button.disabled=false}catch{status.textContent=c.invalid}});
 button.onclick=async()=>{if(!out.value)return;const ticket=revision;try{await navigator.clipboard.writeText(out.value);if(ticket===revision)status.textContent=c.copied}catch{if(ticket===revision){out.focus();out.select();status.textContent=c.fallback}}};
 form.querySelector("fieldset").disabled=false;
}
