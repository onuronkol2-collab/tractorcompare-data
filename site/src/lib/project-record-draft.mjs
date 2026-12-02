/** In-memory draft suspension for explicit local record fields only. No persistence. */
export function captureProjectDraft(form,names){
 const fields=names.map(name=>[name,form.elements.namedItem(name)]);
 // A browser can hold unparseable typed number/date text that value cannot expose.
 // Do not switch modes and lose that text.
 if(fields.some(([,el])=>!el||el.validity?.badInput))return null;
 return fields.map(([name,el])=>({name,value:el.value,option:name==="machine"?el.selectedOptions?.[0]?.textContent:null}));
}
export function restoreProjectDraft(form,draft){
 if(!Array.isArray(draft))return false;
 const fields=draft.map(row=>[row,form.elements.namedItem(row.name)]);
 if(fields.some(([,el])=>!el))return false;
 for(const [row,el] of fields){
  // Retain a removed machine as an orphaned selection; the existing save
  // validator still rejects assigning a removed machine to a new record.
  if(row.name==="machine"&&row.value&&el.options&&![...el.options].some(option=>option.value===row.value)){
   el.add(new Option(row.option||row.value,row.value));
  }
  el.value=row.value;
 }
 return true;
}
