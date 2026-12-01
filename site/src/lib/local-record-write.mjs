/** Validate/normalize before writing and compare the exact last-read snapshot.
 * This detects stale storage; localStorage offers no atomic compare-and-swap
 * across tabs. Never retry a rejected mutation against new data automatically. */
export function commitLocalRows(storage,key,expectedRaw,next,read){
 if(typeof key!=="string"||!key||!(expectedRaw===null||typeof expectedRaw==="string")||typeof read!=="function"||!Array.isArray(next))throw Error("invalid storage write");
 const rows=read(JSON.stringify(next));
 // A permissive reader must not silently discard requested records.
 if(!Array.isArray(rows)||rows.length!==next.length)throw Error("storage normalization lost records");
 const raw=JSON.stringify(rows);
 // Require the canonical serialization to round-trip without another edit.
 const validated=read(raw);
 if(!Array.isArray(validated)||JSON.stringify(validated)!==raw)throw Error("unstable storage serialization");
 if(storage.getItem(key)!==expectedRaw)return null;
 storage.setItem(key,raw);
 // Detect an observable intervening write or unavailable readback. Never
 // restore expectedRaw or retry: that could overwrite another tab's data.
 // This verifies only the observed bytes, not atomic cross-tab isolation.
 if(storage.getItem(key)!==raw)throw Error("storage write could not be verified");
 return {rows:validated,raw};
}
/** Keep an explicit filter even after its last matching row disappears.
 * The caller validates the selected value against its own filter policy. */
export function retainFilterValues(values,selected=""){
 return [...new Set([...values,...(selected?[selected]:[])])];
}
