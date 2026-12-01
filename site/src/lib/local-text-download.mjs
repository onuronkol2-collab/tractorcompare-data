/** Explicit user-initiated local download; no network or persistence. */
export function downloadLocalText(name,text){
 if(typeof name!=="string"||!/^tractorvs-[a-z0-9-]{1,80}\.txt$/.test(name)||typeof text!=="string"||!text.trim()||new TextEncoder().encode(text).byteLength>100000)throw Error("invalid download");
 const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
 try{const a=document.createElement("a");a.href=url;a.download=name;a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}
}
