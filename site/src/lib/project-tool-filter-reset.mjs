/** Reset only the explicit filter controls; never reset a data-entry form or write storage. */
export function bindProjectFilterReset(button,controls,render,{binding,defaults=controls.map(()=>"")}={}){
 const sync=()=>{if(button)button.disabled=controls.length===0||defaults.length!==controls.length||controls.some(el=>!el||el.disabled)};
 if(!button)return {sync};
 button.addEventListener("click",()=>{
  sync();if(button.disabled)return;
  for(let i=0;i<controls.length;i++)controls[i].value=defaults[i];
  binding?.reset();
  render();
  if(!controls[0].disabled)controls[0].focus();
 });
 sync();
 return {sync};
}
