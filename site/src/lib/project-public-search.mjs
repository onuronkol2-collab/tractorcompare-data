import {bindCommittedSearch,formatResultCount} from "./committed-search.mjs";
import {normalizeModelSearch} from "./farm-model-search.mjs";
/** Literal, bounded, accent-folded public text matching. No fuzzy evidence claims. */
export function compilePublicSearch(query){
 if(typeof query!=="string"||query.length>160)return ()=>false;
 const terms=normalizeModelSearch(query).split(" ").filter(Boolean);
 return key=>terms.every(term=>key.includes(term));
}
export function publicSearchMatches(key,query){
 return compilePublicSearch(query)(key);
}
/** Scoped progressive enhancement; never changes source text, links or underlying data. */
const mountedSearches=new WeakMap();
export function mountProjectPublicSearch(root){
 if(mountedSearches.has(root))return mountedSearches.get(root);
 const q=s=>root.querySelector(s),panel=q("[data-project-search-panel]"),input=q("[data-project-query]"),clear=q("[data-project-query-clear]"),status=q("[data-project-search-status]");
 const rows=[...root.querySelectorAll("[data-project-search-row]")];
 if(!panel||!input||!clear||!status||!rows.length)return null;
 const copy=JSON.parse(root.dataset.projectSearchCopy||"{}"),lang=root.dataset.projectSearchLang||"en";
 if(typeof copy.records!=="string"||typeof copy.noMatches!=="string")return null;
 const indexed=rows.map(el=>({el,key:normalizeModelSearch([el.textContent,...[...el.querySelectorAll("a[href]")].map(a=>a.getAttribute("href"))].join(" "))}));
 let visible=rows;
 function render(){
  // Compile the same bounded query once, not once per indexed evidence row.
  const matches=compilePublicSearch(binding.value());visible=[];
  for(const {el,key} of indexed){const match=matches(key);el.hidden=!match;if(match)visible.push(el)}
  const message=visible.length?formatResultCount(copy.records,visible.length,rows.length,lang):copy.noMatches;
  if(status.textContent!==message)status.textContent=message;
  root.dispatchEvent(new Event("project-public-search-change"));
 }
 const binding=bindCommittedSearch(input,render);
 clear.addEventListener("click",()=>{input.value="";binding.reset();render();input.focus()});
 panel.hidden=false;input.disabled=clear.disabled=false;render();
 const api={visibleRows:()=>visible.slice()};mountedSearches.set(root,api);return api;
}
