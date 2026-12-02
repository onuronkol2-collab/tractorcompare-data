import {bindProjectFilterReset} from "./project-tool-filter-reset.mjs";
import {filterAtlasRows,atlasRowsCsv} from "./catalog-atlas.mjs";
import {bindCommittedSearch} from "./committed-search.mjs";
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
  for(const row of rows)row.el.hidden=!visible.has(row);
  for(const section of sections){section.hidden=!groups.has(section.dataset.atlasSection);if(filtered&&!section.hidden)section.open=true}
  status.textContent=selected.length?c[18]+": "+fmt.format(selected.length):c[19];download.disabled=!selected.length;
 }
 const binding=bindCommittedSearch(input,render);
 group.addEventListener("change",render);state.addEventListener("change",render);
 for(const el of [group,state,input,full])el.disabled=false;
 const filterReset=bindProjectFilterReset(root.querySelector("[data-project-filter-reset]"),[group,state,input],render,{binding});
 full.onclick=()=>save(root.dataset.csv||"","tractorvs-catalog-atlas.csv");
 download.onclick=()=>{render();if(selected.length)save(atlasRowsCsv(selected),"tractorvs-catalog-atlas-filtered.csv")};
 render();
}
