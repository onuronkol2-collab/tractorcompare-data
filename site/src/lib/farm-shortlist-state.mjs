import {readShortlist} from "./farm-extras.mjs";
import {commitLocalRows} from "./local-record-write.mjs";
import {decisionComparisonHref} from "./decision-workbench.mjs";
export const SHORTLIST_KEY="tractorvs:model-shortlist:v1";
export function readShortlistRaw(raw){
 if(raw===null)return [];
 if(typeof raw!=="string"||raw.length>8192)throw Error("invalid shortlist");
 return readShortlist(JSON.parse(raw));
}
// No filtering against today's catalogue: unavailable entries remain removable
// and may become available again. A stale observable snapshot is never overwritten.
export function commitShortlist(storage,expectedRaw,next){
 return commitLocalRows(storage,SHORTLIST_KEY,expectedRaw,next,readShortlistRaw);
}
/** Explicit user-requested repair only; never overwrite valid or changed bytes.
 * The underlying helper verifies observable snapshots, not atomic isolation. */
export function resetInvalidShortlist(storage,expectedRaw){
 if(typeof expectedRaw!=="string")throw Error("Expected invalid snapshot");
 let invalid=false;try{readShortlistRaw(expectedRaw)}catch{invalid=true}
 if(!invalid)throw Error("Refuse resetting a readable shortlist");
 return commitShortlist(storage,expectedRaw,[]);
}
export function shortlistComparisonHref(path,rows,selected,modelIds){
 if(!Array.isArray(selected)||selected.length!==2||new Set(selected).size!==2||!(modelIds instanceof Map))return null;
 let saved;try{saved=readShortlist(rows)}catch{return null}
 if(!selected.every(slug=>saved.includes(slug)&&modelIds.has(slug)))return null;
 return decisionComparisonHref(path,modelIds.get(selected[0]),modelIds.get(selected[1]));
}
