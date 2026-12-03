import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {filterAtlasRows,atlasRowsCsv,filterAtlasBrands,atlasBrandCsv} from "./catalog-atlas.mjs";
import {bindCommittedSearch,formatResultCount} from "./committed-search.mjs";
export function mountCatalogAtlas(root){
 if(root.dataset.mounted)return;root.dataset.mounted="true";
 const q=s=>root.querySelector(s),full=q("[data-atlas-export]");if(!full)return;
 const group=q("[data-atlas-group-filter]"),state=q("[data-atlas-state-filter]"),input=q("[data-atlas-query]"),status=q("[data-atlas-status]"),download=q("[data-atlas-filtered-export]");
 const c=JSON.parse(root.dataset.copy),fmt=new Intl.NumberFormat(root.dataset.locale),sections=[...root.querySelectorAll("[data-atlas-section]")];
 const rows=[...root.querySelectorAll("tr[data-atlas-group]")].map(el=>({el,group:el.dataset.atlasGroup,value:el.dataset.atlasKnown==="true"?el.dataset.atlasValue:null,count:Number(el.dataset.atlasCount)}));
 let selected=[];
 function save(text,name){const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));try{const a=document.createElement("a");a.href=url;a.download=name;a.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),1000)}}
 function render(){
  const query=binding.value();try{selected=filterAtlasRows(rows,group.value,state.value,query)}catch{selected=[]}
  const visible=new Set(selected),groups=new Set(selected.map(r=>r.group)),filtered=Boolean(group.value||state.value||query.trim());
  for(const row of rows){const hidden=!visible.has(row);if(row.el.hidden!==hidden)row.el.hidden=hidden;}
  for(const section of sections){
   const hidden=!groups.has(section.dataset.atlasSection);
   if(section.hidden!==hidden)section.hidden=hidden;
   if(filtered&&!section.hidden&&!section.open)section.open=true;
  }
  const message=selected.length?c[18]+": "+fmt.format(selected.length):c[19];
  if(status.textContent!==message)status.textContent=message;
  if(download.disabled!==!selected.length)download.disabled=!selected.length;
 }
 const binding=bindCommittedSearch(input,render);
 group.addEventListener("change",render);state.addEventListener("change",render);
 for(const el of [group,state,input,full])el.disabled=false;
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[group,state,input],render,{binding});
 full.onclick=()=>save(root.dataset.csv||"","tractorvs-catalog-atlas.csv");
 download.onclick=()=>{render();if(selected.length)save(atlasRowsCsv(selected),"tractorvs-catalog-atlas-filtered.csv")};
 render();
 const brandInput=q("[data-atlas-brand-query]"),brandClear=q("[data-atlas-brand-clear]"),brandExport=q("[data-atlas-brand-export]"),brandStatus=q("[data-atlas-brand-status]");
 if(brandInput&&brandClear&&brandExport&&brandStatus){
  const brands=[...root.querySelectorAll("[data-atlas-brand]")].map(el=>({el,brand:el.dataset.atlasBrand||null,total:Number(el.dataset.atlasBrandTotal),market:Number(el.dataset.atlasBrandMarket),year:Number(el.dataset.atlasBrandYear),engine:Number(el.dataset.atlasBrandEngine)}));
  let matching=[];
  const renderBrands=()=>{try{matching=filterAtlasBrands(brands,brandBinding.value())}catch{matching=[]}
   const shown=new Set(matching);for(const row of brands){const hidden=!shown.has(row);if(row.el.hidden!==hidden)row.el.hidden=hidden;}
   const message=formatResultCount(root.dataset.brandCountCopy,matching.length,brands.length,root.dataset.locale);
   if(brandStatus.textContent!==message)brandStatus.textContent=message;
   if(brandExport.disabled!==!matching.length)brandExport.disabled=!matching.length;
  };
  const brandBinding=bindCommittedSearch(brandInput,renderBrands);brandInput.disabled=brandClear.disabled=false;
  bindProjectFilterReset(brandClear,[brandInput],renderBrands,{binding:brandBinding});
  brandExport.onclick=()=>{renderBrands();if(matching.length)save(atlasBrandCsv(matching),"tractorvs-catalog-brand-coverage.csv")};
  renderBrands();
 }
}
