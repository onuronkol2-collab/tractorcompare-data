import {requestDraft,REQUEST_GUIDES} from "./farm-request.mjs";
import {downloadLocalText} from "./local-text-download.mjs";
export function mountFarmRequest(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),form=q("form"),out=q("[data-request-output]"),wrap=q("[data-request-wrap]"),button=q("[data-request-copy]"),download=q("[data-request-download]"),status=q("[data-request-status]");
 const p=JSON.parse(root.dataset.contentCopy||"{}"),kind=form.elements.namedItem("kind"),guide=q("[data-request-guidance]");
 const syncGuide=()=>{if(guide)guide.textContent=p[REQUEST_GUIDES[kind.value]]||""};
 kind.addEventListener("change",syncGuide);form.addEventListener("reset",()=>queueMicrotask(syncGuide));
 let revision=0,snapshot=null;
 const values=()=>Object.fromEntries(new FormData(form));
 const clear=()=>{revision++;snapshot=null;out.value="";wrap.hidden=true;button.disabled=download.disabled=true;status.textContent=""};
 for(const event of ["input","change","reset"])form.addEventListener(event,clear);
 form.addEventListener("invalid",clear,true);
 form.addEventListener("submit",e=>{e.preventDefault();clear();if(!form.reportValidity())return;try{const input=values();out.value=requestDraft(input,c,p);snapshot=JSON.stringify(input);wrap.hidden=false;button.disabled=download.disabled=false}catch{status.textContent=c.invalid}});
 const current=()=>{if(!out.value||snapshot!==JSON.stringify(values())||!form.checkValidity()){clear();return false}return true};
 button.onclick=async()=>{if(!current())return;const ticket=++revision;try{await navigator.clipboard.writeText(out.value);if(ticket===revision&&current())status.textContent=c.copied}catch{if(ticket===revision&&current()){out.focus();out.select();status.textContent=c.fallback}}};
 download.onclick=()=>{if(!current())return;revision++;try{downloadLocalText("tractorvs-farm-request.txt",out.value);status.textContent=""}catch{status.textContent=c.downloadError}};
 form.querySelector("fieldset").disabled=false;syncGuide();
}
