import {readJobsStrict} from "./field-log.mjs";
import {GARAGE_KEY,readMachines} from "./machinery.mjs";
import {PLANNER_KEY,readEntries} from "./farm-planner.mjs";
import {ACCOUNTS_KEY,readRecords} from "./farm-accounts.mjs";
export const SECTIONS=Object.freeze({
 field:{key:"tractorvs-field-log-v1",read:readJobsStrict},
 machines:{key:GARAGE_KEY,read:readMachines},
 planner:{key:PLANNER_KEY,read:readEntries},
 accounts:{key:ACCOUNTS_KEY,read:readRecords}
});
export const MAX_BACKUP_BYTES=2000000;
export function createBackup(storage){
 return {format:"tractorvs-farm-backup",version:1,sections:Object.fromEntries(Object.entries(SECTIONS).map(([id,s])=>[id,s.read(storage.getItem(s.key))]))};
}
export function parseBackup(raw){
 if(typeof raw!=="string"||raw.length>MAX_BACKUP_BYTES||new TextEncoder().encode(raw).byteLength>MAX_BACKUP_BYTES)throw Error("invalid backup");
 const b=JSON.parse(raw);
 if(!b||typeof b!=="object"||Array.isArray(b)||Object.keys(b).length!==3||b.format!=="tractorvs-farm-backup"||b.version!==1||!b.sections||Object.keys(b.sections).length!==4)throw Error("invalid backup");
 return Object.fromEntries(Object.entries(SECTIONS).map(([id,s])=>{
  if(!Object.hasOwn(b.sections,id)||!Array.isArray(b.sections[id]))throw Error("missing section");
  return [id,s.read(JSON.stringify(b.sections[id]))];
 }));
}
export function planMerge(section,existing,incoming){
 if(!Object.hasOwn(SECTIONS,section))throw Error("unknown section");
 const read=SECTIONS[section].read,old=read(JSON.stringify(existing)),fresh=read(JSON.stringify(incoming)),byId=new Map(old.map(r=>[r.id,r]));
 let identical=0;const additions=[];
 for(const r of fresh){
  const previous=byId.get(r.id);
  if(previous){if(JSON.stringify(previous)!==JSON.stringify(r))throw Error("record conflict");identical++}
  else additions.push(r);
 }
 const merged=read(JSON.stringify([...old,...additions]));
 return {added:additions.length,identical,merged};
}

/** The preview is valid only while its original section snapshot is unchanged.
 * Missing storage (null) is distinct from an existing empty section ("[]").
 * This is a stale-preview check, not an atomic cross-tab storage transaction. */
export function restorePreviewCurrent(storage,section,raw){
 if(!Object.hasOwn(SECTIONS,section))return false;
 return storage.getItem(SECTIONS[section].key)===raw;
}

/** Read independent section counts; corrupt/unavailable is unknown, never zero. */
export function backupSectionCounts(storage){
 return Object.fromEntries(Object.entries(SECTIONS).map(([id,section])=>{try{return [id,section.read(storage.getItem(section.key)).length]}catch{return [id,null]}}));
}
