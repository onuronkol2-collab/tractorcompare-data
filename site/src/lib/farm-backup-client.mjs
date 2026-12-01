import {commitLocalRows} from "./local-record-write.mjs";
import {SECTIONS,MAX_BACKUP_BYTES,createBackup,parseBackup,planMerge,restorePreviewCurrent} from "./farm-backup.mjs";
export function mountBackup(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),q=s=>root.querySelector(s),file=q("[data-backup-file]"),section=q("[data-backup-section]"),preview=q("[data-backup-preview]"),apply=q("[data-backup-apply]"),status=q("[data-backup-status]"),exportButton=q("[data-backup-export]");
 let prepared=null,revision=0;
 function clear(){prepared=null;apply.disabled=true;revision++;status.textContent=""}
 file.addEventListener("change",clear);section.addEventListener("change",clear);
 function invalidateStalePreview(){
  if(!prepared)return;
  try{
   if(restorePreviewCurrent(localStorage,prepared.id,prepared.raw))return;
   clear();status.textContent=c[17];
  }catch{clear();status.textContent=c[13]}
 }
 // Same-document edits and other tabs should retire a stale preview before
 // the user presses Apply. The final storage check is still required.
 window.addEventListener("storage",e=>{
  if(prepared&&(e.key===null||e.key===SECTIONS[prepared.id].key))invalidateStalePreview();
 });
 window.addEventListener("tractorvs-farm-records-changed",invalidateStalePreview);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)invalidateStalePreview()});
 exportButton.onclick=()=>{
  try{const data=JSON.stringify(createBackup(localStorage));if(new TextEncoder().encode(data).byteLength>MAX_BACKUP_BYTES)throw Error("backup too large");const url=URL.createObjectURL(new Blob([data],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="tractorvs-farm-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  catch{status.textContent=c[13]}
 };
 preview.onclick=async()=>{
  clear();const ticket=revision,chosen=file.files?.[0],id=section.value;
  if(!chosen||chosen.size>MAX_BACKUP_BYTES){status.textContent=c[13];return}
  try{
   const incoming=parseBackup(await chosen.text());
   if(ticket!==revision)return;
   const s=SECTIONS[id],raw=localStorage.getItem(s.key),plan=planMerge(id,s.read(raw),incoming[id]);
   prepared={id,raw,plan};status.textContent=c[11]+": "+plan.added+" · "+c[12]+": "+plan.identical;apply.disabled=!plan.added;
  }catch{if(ticket===revision)status.textContent=c[13]}
 };
 apply.onclick=()=>{
  if(!prepared||prepared.id!==section.value)return;
  const p=prepared,s=SECTIONS[p.id];
  if(!window.confirm(c[16]))return;
  try{
   if(prepared!==p||section.value!==p.id||!restorePreviewCurrent(localStorage,p.id,p.raw)){clear();status.textContent=c[17];return}
   if(!p.plan.added){status.textContent=c[15];return}
   if(!commitLocalRows(localStorage,s.key,p.raw,p.plan.merged,s.read)){clear();status.textContent=c[17];return}
  }catch{clear();status.textContent=c[13];return}
  clear();status.textContent=c[14];
  window.dispatchEvent(new StorageEvent("storage",{key:s.key,storageArea:localStorage}));
 };
 for(const control of [file,section,preview,exportButton])control.disabled=false;
}
