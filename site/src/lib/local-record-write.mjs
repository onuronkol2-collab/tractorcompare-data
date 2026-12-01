/** Validate/normalize before writing and compare the exact last-read snapshot.
 * This detects stale storage; localStorage offers no atomic compare-and-swap
 * across tabs. Never retry a rejected mutation against new data automatically. */
export function commitLocalRows(storage,key,expectedRaw,next,read){
 if(typeof key!=="string"||!key||!(expectedRaw===null||typeof expectedRaw==="string")||typeof read!=="function"||!Array.isArray(next))throw Error("invalid storage write");
 const rows=read(JSON.stringify(next)),raw=JSON.stringify(rows);
 // Validate the final canonical serialization as well (size and schema).
 read(raw);
 if(storage.getItem(key)!==expectedRaw)return null;
 storage.setItem(key,raw);
 return {rows,raw};
}
/** Keep an explicit filter even after its last matching row disappears.
 * The caller validates the selected value against its own filter policy. */
export function retainFilterValues(values,selected=""){
 return [...new Set([...values,...(selected?[selected]:[])])];
}
