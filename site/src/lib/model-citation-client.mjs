import {wrapCardText,modelCitation} from "./model-citation.mjs";
export function mountCitation(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),out=root.querySelector("[data-citation-value]"),wrap=root.querySelector("[data-citation-wrap]"),status=root.querySelector("[data-citation-status]");
 let revision=0;
 const card=root.querySelector("[data-citation-card]"),select=root.querySelector("[data-citation-select]"),buttons=[...root.querySelectorAll("[data-citation-kind]")];
 let citation=null;
 function refresh(){revision++;citation=null;out.value="";wrap.hidden=true;status.textContent="";try{if(select.value)citation=modelCitation(select.value,select.selectedOptions[0].textContent)}catch{};for(const b of [...buttons,card])b.disabled=!citation;}
 select.disabled=select.options.length<2;select.addEventListener("change",refresh);
 if(card){card.onclick=async()=>{if(!citation)return;const chosen=citation;
  card.disabled=true;const ticket=++revision;status.textContent="";
  try{
   const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");if(!ctx)throw Error("canvas unavailable");
   canvas.width=1200;ctx.font="bold 48px system-ui, sans-serif";
   const name=wrapCardText(chosen.label,v=>ctx.measureText(v).width,1060);
   ctx.font="26px system-ui, sans-serif";
   const url=wrapCardText(chosen.url,v=>ctx.measureText(v).width,1060);
   const note=wrapCardText(c[8],v=>ctx.measureText(v).width,1060);
   canvas.height=Math.max(630,250+name.length*65+url.length*38+note.length*38);
   if(canvas.height>16000)throw Error("oversized card");
   ctx.fillStyle="#10271d";ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.fillStyle="#78cf99";ctx.fillRect(0,0,1200,12);ctx.font="bold 32px system-ui, sans-serif";ctx.fillText("TractorVS",70,75);
   let y=150;ctx.fillStyle="#ffffff";ctx.font="bold 48px system-ui, sans-serif";for(const line of name){ctx.fillText(line,70,y,1060);y+=65}
   y+=40;ctx.fillStyle="#b6e7c7";ctx.font="26px system-ui, sans-serif";for(const line of url){ctx.fillText(line,70,y,1060);y+=38}
   y+=35;ctx.fillStyle="#d4e2da";for(const line of note){ctx.fillText(line,70,y,1060);y+=38}
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));if(!blob)throw Error("PNG unavailable");if(ticket!==revision)return;
   const href=URL.createObjectURL(blob),a=document.createElement("a");a.href=href;a.download="tractorvs-model-source.png";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
  }catch{if(ticket===revision)status.textContent=c[9]}finally{card.disabled=!citation}
 };}

 for(const button of root.querySelectorAll("[data-citation-kind]")){
  button.onclick=async()=>{
   const kind=button.dataset.citationKind;if(kind!=="text"&&kind!=="html")return;
   const ticket=++revision,value=citation?.[kind];if(!value)return;
   out.value=value;wrap.hidden=false;status.textContent="";
   try{await navigator.clipboard.writeText(value);if(ticket===revision)status.textContent=c[4]}
   catch{if(ticket===revision){out.focus();out.select();status.textContent=c[3]}}
  }
 }
 refresh();
}
