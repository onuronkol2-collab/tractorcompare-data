/** Local-only readable report fallback. Never persists values or uses the network. */
export function mountProjectReportPreview(scope,isCurrent){
 const panel=scope.querySelector("[data-project-report-preview]"),field=panel?.querySelector("textarea"),summary=panel?.querySelector("summary");
 if(!panel||!field||!summary)return {show(){},clear(){},reveal(){}};
 const clear=()=>{panel.open=false;panel.hidden=true;field.value=""};
 const check=()=>{if(!field.value||!isCurrent()){clear();return false}return true};
 summary.addEventListener("click",event=>{if(!check())event.preventDefault()});
 field.addEventListener("focus",check);
 return {
  show(text){panel.open=false;field.value=text;panel.hidden=!text},
  clear,
  reveal(){if(check()){panel.open=true;field.focus();field.select()}}
 };
}
/** Exact form submission snapshot, including the order and identities of successful controls.
 * Reject non-text entries. No private values leave the current document. */
export function projectFormSnapshot(form){
 const pairs=[...new FormData(form)];
 if(pairs.some(([,value])=>typeof value!=="string"))throw TypeError("Unexpected form value");
 return JSON.stringify(pairs);
}
/** Read only the submitted, enabled named inputs and selects for a report.
 * Optional blank inputs remain explicitly unknown. Slot legends distinguish
 * repeated operations. Split into bounded blocks accepted by the report builder. */
export function projectInputReportBlocks(form,title){
 const data=new FormData(form),entries=[];
 for(const el of form.querySelectorAll("input[name],select[name]")){
  if(el.matches(":disabled")||!data.has(el.name))continue;
  const label=el.closest("label"),text=label?[...label.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim():"";
  if(!text)throw Error("Missing input label");
  const legend=el.closest("[data-task-slot]")?.querySelector("legend")?.textContent?.trim();
  const value=el.selectedOptions?.[0]?.textContent||el.value;
  entries.push([(legend?legend+" — ":"")+text,value||"—"]);
 }
 const blocks=[];for(let i=0;i<entries.length;i+=30)blocks.push({title,entries:entries.slice(i,i+30)});
 return blocks;
}
