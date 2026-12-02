import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {revealProjectDisclosure} from "../src/lib/project-tool-disclosure.mjs";
test("exact visible disclosure opens; unrelated and hidden disclosures stay closed",()=>{
 const target={id:"farm-ownership-plan",open:false,hidden:false},other={id:"farm-field-plan",open:false,hidden:false},hidden={id:"atlas-market",open:false,hidden:true};
 const scope={querySelectorAll(selector){assert.equal(selector,"details[data-project-disclosure]");return [target,other,hidden];}};
 for(const hash of ["#atlas-market","#other","#[id]","#farm-ownership-plan%20","#","",null])assert.equal(revealProjectDisclosure(scope,hash),false);
 assert.equal(hidden.open,false);assert.equal(other.open,false);
 assert.equal(revealProjectDisclosure(scope,"#farm-ownership-plan"),true);
 assert.equal(target.open,true);assert.equal(other.open,false);
});
test("opted-in tools import scoped styles",()=>{
 for(const name of ["FarmEstimates","FarmInvestmentPlanning","FarmPartialBudgetV157","FarmOwnershipAlternatives","EquipmentReference","FarmRequest","CatalogAtlas","FarmAccounts","FarmPlanner","FarmOverview","FieldLog","Machinery","FarmBackup","ModelCitation","SourceNetwork","KnowledgePath","TractorParts","PriceObservations","TractorMarketPrice","TractorIntelligencePanel","ReviewedFamilyComparison","ForumTopic","ForumMediaGallery","ForumMemberPanel","TestReferences","TractorResearchTools","TractorTechnicalDeepDive","WorkCard","TractorSelectionGuide","BrandDirectory"]){
  const source=readFileSync(new URL("../src/components/"+name+".astro",import.meta.url),"utf8");
  assert.match(source,/import "\.\.\/styles\/project-tool-usability\.css";/);
  assert.match(source,/<(?:section|article|div) data-project-tool-usability\b/);
 }
 const css=readFileSync(new URL("../src/styles/project-tool-usability.css",import.meta.url),"utf8");
 assert.match(css,/\[data-project-tool-usability\].*:focus-visible/);
 assert.match(css,/min-block-size:\s*44px/);
 const explicitHidden="[data-project-tool-usability] :is([data-project-search-row],[data-project-search-panel])[hidden]{display:none!important}";
 assert.ok(css.includes(explicitHidden));
 assert.doesNotMatch(css.replace(explicitHidden,""),/display:\s*none|overflow:\s*hidden/);
});

test("filter reset is scoped, synchronizes committed search once and preserves disabled gates",async()=>{
 const {bindProjectFilterReset}=await import("../src/lib/project-tool-filter-reset.mjs");
 const {bindCommittedSearch}=await import("../src/lib/committed-search.mjs");
 const make=(value="",disabled=false)=>{const handlers={};return {value,disabled,focused:0,addEventListener(k,fn){(handlers[k]??=[]).push(fn)},emit(k,e={}){for(const fn of handlers[k]||[])fn(e)},focus(){this.focused++}}};
 const button=make(),query=make("initial"),sort=make("domain"),draft=make("do not discard");
 let commits=0,renders=0;
 const binding=bindCommittedSearch(query,()=>commits++);
 query.emit("compositionstart");query.value="未確定";query.emit("input",{isComposing:true});assert.equal(binding.value(),"initial");
 const reset=bindProjectFilterReset(button,[query,sort],()=>{renders++;assert.equal(binding.value(),"")},{binding,defaults:["","models"]});
 button.emit("click");
 assert.equal(query.value,"");assert.equal(sort.value,"models");assert.equal(draft.value,"do not discard");
 assert.equal(renders,1);assert.equal(commits,0);assert.equal(query.focused,1);
 query.emit("compositionend");assert.equal(commits,0);
 query.disabled=true;query.value="protected";reset.sync();assert.equal(button.disabled,true);
 button.emit("click");assert.equal(query.value,"protected");assert.equal(renders,1);
 query.disabled=false;reset.sync();assert.equal(button.disabled,false);
 const wrong=make();bindProjectFilterReset(wrong,[query,sort],()=>assert.fail("invalid reset"),{defaults:[""]});assert.equal(wrong.disabled,true);
});
test("reset controls have explicit localized labels for every supported locale",()=>{
 const copy=JSON.parse(readFileSync(new URL("../src/lib/project-tool-copy.json",import.meta.url),"utf8"));
 assert.deepEqual(Object.keys(copy).sort(),["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"].sort());
 for(const item of Object.values(copy)){assert.ok(item.filters.trim());assert.ok(item.inputs.trim());assert.notEqual(item.filters,item.inputs);}
});

test("record feedback and backup action labels are complete in every locale",async()=>{
 const {formatResultCount}=await import("../src/lib/committed-search.mjs");
 const copy=JSON.parse(readFileSync(new URL("../src/lib/project-tool-copy.json",import.meta.url),"utf8"));
 for(const [lang,item] of Object.entries(copy)){
  for(const k of ["records","noMatches","saved","deleted","deleteJob","editing","saveChanges","cancelBackup","backupPending","backupChoose"])assert.equal(typeof item[k],"string");
  assert.equal(item.records.split("{visible}").length,2);
  assert.equal(item.records.split("{total}").length,2);
  const result=formatResultCount(item.records,0,2,lang);
  assert.doesNotMatch(result,/\{(?:visible|total)\}/);
 }
});

test("public source search is bounded, literal and preserves meaningful non-Latin characters",async()=>{
 const {publicSearchMatches}=await import("../src/lib/project-public-search.mjs");
 const {normalizeModelSearch}=await import("../src/lib/farm-model-search.mjs");
 const key=normalizeModelSearch("İş makinesi ÖLÇÜM — 5100 GS ガイド — https://example.org/document.pdf");
 for(const query of ["is makinesi","ölçüm 5100","ガイド","document.pdf",""])assert.equal(publicSearchMatches(key,query),true,query);
 for(const query of ["ガイト","5200","[.*]","a".repeat(161),null])assert.equal(publicSearchMatches(key,query),false,String(query));
});
test("public source search updates only the scoped rows, retains committed query and clear restores rows",async()=>{
 const {mountProjectPublicSearch}=await import("../src/lib/project-public-search.mjs");
 const control=(extras={})=>{const listeners={};return {value:"",hidden:false,disabled:false,textContent:"",addEventListener(name,fn){(listeners[name]??=[]).push(fn)},emit(name,event={}){for(const fn of listeners[name]||[])fn(event)},focus(){this.focused=true},...extras}};
 const input=control(),clear=control(),panel=control({hidden:true}),status=control(),outside=control({textContent:"not a source"});
 const rows=["5090 GS","5100 GS"].map(textContent=>control({textContent,querySelectorAll(){return []}}));
 const nodes={"[data-project-query]":input,"[data-project-query-clear]":clear,"[data-project-search-panel]":panel,"[data-project-search-status]":status};
 const root={dataset:{projectSearchCopy:JSON.stringify({records:"{visible}/{total}",noMatches:"None"}),projectSearchLang:"en"},querySelector:k=>nodes[k],querySelectorAll:()=>rows,dispatchEvent(){}};
 const api=mountProjectPublicSearch(root);
 assert.equal(mountProjectPublicSearch(root),api);
 assert.equal(panel.hidden,false);assert.equal(status.textContent,"2/2");
 input.value="5100";input.emit("input");assert.deepEqual(api.visibleRows(),[rows[1]]);assert.equal(rows[0].hidden,true);
 input.emit("compositionstart");input.value="missing";input.emit("input",{isComposing:true});assert.equal(status.textContent,"1/2");
 input.emit("compositionend");assert.equal(status.textContent,"None");assert.equal(api.visibleRows().length,0);
 clear.emit("click");assert.equal(status.textContent,"2/2");assert.deepEqual(api.visibleRows(),rows);assert.equal(input.focused,true);assert.equal(outside.hidden,false);
});
