import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {wrapCardText,modelCitation} from "./model-citation.mjs";
import {catalogueSearchIndex,matchesCatalogueSearch,normalizeTractorQuery} from "./search.ts";
import {bindCommittedSearch} from "./committed-search.mjs";
export function mountCitation(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const c=JSON.parse(root.dataset.copy),out=root.querySelector("[data-citation-value]"),wrap=root.querySelector("[data-citation-wrap]"),status=root.querySelector("[data-citation-status]");
 let revision=0;
 const card=root.querySelector("[data-citation-card]"),select=root.querySelector("[data-citation-select]"),buttons=[...root.querySelectorAll("[data-citation-kind]")];
 const modelLink=root.querySelector("[data-citation-open]");
 let citation=null;
 function refresh(){revision++;citation=null;out.value="";wrap.hidden=true;status.textContent="";try{if(select.value)citation=modelCitation(select.value,select.selectedOptions[0].textContent)}catch{};for(const b of [...buttons,card].filter(Boolean))b.disabled=!citation;if(modelLink){modelLink.hidden=!citation;if(citation)modelLink.href=citation.url;else modelLink.removeAttribute("href")}}
 const isCurrent=()=>{try{return !!citation&&modelCitation(select.value,select.selectedOptions[0].textContent).url===citation.url&&modelCitation(select.value,select.selectedOptions[0].textContent).label===citation.label}catch{return false}};
 const search=root.querySelector("[data-citation-search]"),count=root.querySelector("[data-citation-count]"),fmt=new Intl.NumberFormat(root.dataset.locale);
 const placeholder=select.options[0],choices=[...select.options].slice(1).map(option=>({option,key:catalogueSearchIndex(option.textContent+" "+option.value,option.dataset.brand||"",option.dataset.model||"",option.dataset.market||null)}));
 function filter(value){
  const query=normalizeTractorQuery(value),terms=query.split(/\s+/).filter(Boolean),selected=select.value;
  const matches=value.length>160?[]:!query?choices:choices.filter(({key})=>matchesCatalogueSearch(key,query,terms));
  select.replaceChildren(placeholder,...matches.map(x=>x.option));select.value=matches.some(x=>x.option.value===selected)?selected:"";
  select.disabled=!matches.length;count.textContent=matches.length?c[13]+": "+fmt.format(matches.length):choices.length?c[14]:"";
  refresh();
 }
 search.disabled=!choices.length;select.disabled=!choices.length;
 const binding=bindCommittedSearch(search,filter);
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[search],()=>filter(binding.value()),{binding});
 select.addEventListener("change",refresh);if(choices.length)count.textContent=c[13]+": "+fmt.format(choices.length);
 if(card){card.onclick=async()=>{if(!isCurrent()){refresh();return}const chosen=citation;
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
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));if(!blob)throw Error("PNG unavailable");if(ticket!==revision)return;if(!isCurrent()){refresh();return}
   const href=URL.createObjectURL(blob),a=document.createElement("a");a.href=href;a.download="tractorvs-model-source.png";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
  }catch{if(ticket===revision)status.textContent=c[9]}finally{if(ticket===revision)card.disabled=!citation}
 };}

 for(const button of root.querySelectorAll("[data-citation-kind]")){
  button.onclick=async()=>{
   const kind=button.dataset.citationKind;if(kind!=="text"&&kind!=="html")return;
   if(!isCurrent()){refresh();return}const ticket=++revision,value=citation?.[kind];if(!value)return;
   out.value=value;wrap.hidden=false;status.textContent="";if(card)card.disabled=!citation;
   try{await navigator.clipboard.writeText(value);if(ticket===revision){if(isCurrent())status.textContent=c[4];else refresh()}}
   catch{if(ticket===revision){if(isCurrent()){out.focus();out.select();status.textContent=c[3]}else refresh()}}
  }
 }
 refresh();
}
