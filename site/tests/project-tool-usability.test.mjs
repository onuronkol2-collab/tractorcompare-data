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
 for(const name of ["FarmEstimates","FarmInvestmentPlanning","FarmPartialBudgetV157","FarmOwnershipAlternatives","EquipmentReference","FarmRequest","CatalogAtlas","FarmAccounts","FarmPlanner","FarmOverview","FieldLog","Machinery","FarmBackup","ModelCitation","SourceNetwork","KnowledgePath","TractorParts","PriceObservations","TractorMarketPrice","TractorIntelligencePanel","ReviewedFamilyComparison","ForumTopic","ForumMediaGallery","ForumMemberPanel","TestReferences","TractorResearchTools","WorkCard","TractorSelectionGuide","BrandDirectory"]){
  const source=readFileSync(new URL("../src/components/"+name+".astro",import.meta.url),"utf8");
  assert.match(source,/import "\.\.\/styles\/project-tool-usability\.css";/);
  assert.match(source,/<(?:section|article|div) data-project-tool-usability\b/);
 }
 const css=readFileSync(new URL("../src/styles/project-tool-usability.css",import.meta.url),"utf8");
 assert.match(css,/\[data-project-tool-usability\].*:focus-visible/);
 assert.match(css,/min-block-size:\s*44px/);
 const explicitHidden="[data-project-tool-usability] :is([data-project-search-row],[data-project-search-panel])[hidden]{display:none!important}";
 assert.ok(css.includes(explicitHidden));
 const scenarioHidden="[data-project-tool-usability] .project-comparison-scroll[hidden]{display:none!important}";
 assert.ok(css.includes(scenarioHidden));
 assert.doesNotMatch(css.replace(explicitHidden,"").replace(scenarioHidden,""),/display:\s*none|overflow:\s*hidden/);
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

test("record draft capture is explicit, preserves entered values, and blocks unrepresentable browser input",async()=>{
 const {captureProjectDraft,restoreProjectDraft}=await import("../src/lib/project-record-draft.mjs");
 const fields={title:{value:"pending",validity:{badInput:false}},due:{value:"2027-01-05",validity:{badInput:false}},other:{value:"untouched"}};
 const form={elements:{namedItem:name=>fields[name]||null}};
 const draft=captureProjectDraft(form,["title","due"]);
 assert.deepEqual(draft.map(row=>[row.name,row.value]),[["title","pending"],["due","2027-01-05"]]);
 fields.title.value="edit";fields.due.value="2026-12-01";
 assert.equal(restoreProjectDraft(form,draft),true);
 assert.equal(fields.title.value,"pending");assert.equal(fields.due.value,"2027-01-05");assert.equal(fields.other.value,"untouched");
 fields.title.validity.badInput=true;assert.equal(captureProjectDraft(form,["title"]),null);
 assert.equal(captureProjectDraft(form,["unknown"]),null);
 assert.equal(restoreProjectDraft(form,[...draft,{name:"unknown",value:"bad"}]),false);assert.equal(fields.title.value,"pending");
});
test("local report preview rejects stale snapshots and clears the displayed private text",async()=>{
 const {mountProjectReportPreview}=await import("../src/lib/project-report-preview.mjs");
 const control=()=>{const handlers={};return {addEventListener(name,fn){handlers[name]=fn},emit(name,event){handlers[name]?.(event)},focus(){this.focused=true},select(){this.selected=true}}};
 const field=control(),summary=control(),panel={hidden:true,open:false,querySelector:sel=>sel==="textarea"?field:summary};
 const scope={querySelector:()=>panel};let current=true;
 const preview=mountProjectReportPreview(scope,()=>current);
 preview.show("Entered assumptions");assert.equal(panel.hidden,false);assert.equal(panel.open,false);
 preview.reveal();assert.equal(panel.open,true);assert.equal(field.selected,true);
 current=false;let prevented=false;summary.emit("click",{preventDefault(){prevented=true}});
 assert.equal(prevented,true);assert.equal(panel.hidden,true);assert.equal(panel.open,false);assert.equal(field.value,"");
 preview.show("new text");preview.clear();assert.equal(field.value,"");assert.equal(panel.hidden,true);
});
test("calendar month navigation crosses years and stops at supported date boundaries",async()=>{
 const {shiftCalendarMonth}=await import("../src/lib/farm-overview.mjs");
 assert.equal(shiftCalendarMonth("2026-12",1),"2027-01");
 assert.equal(shiftCalendarMonth("2027-01",-1),"2026-12");
 assert.equal(shiftCalendarMonth("1900-01",-1),null);assert.equal(shiftCalendarMonth("2100-12",1),null);
 for(const invalid of ["","2026-00","2026-13","2026-1","2101-01",null])assert.equal(shiftCalendarMonth(invalid,1),null);
 assert.equal(shiftCalendarMonth("2026-12",0),null);
});
test("all project labels for reports, calendar, drafts and evidence tools are present",()=>{
 const copy=JSON.parse(readFileSync(new URL("../src/lib/project-tool-copy.json",import.meta.url),"utf8"));
 for(const [lang,item] of Object.entries(copy))for(const key of ["draftKept","draftInvalid","viewReport","reportText","enteredValues","previousMonth","nextMonth","invalidMonth","resetReading","openModel","searchBrands","downloadBrands","downloadFailed","downloadReport","reportUnavailable","calculatedResults"])assert.ok(typeof item[key]==="string"&&item[key].trim(),lang+":"+key);
});


test("threshold reason text retains distinct boundary values and the localized comparison direction",async()=>{
 const {classify}=await import("../src/lib/tractor-intelligence-core.ts");
 const {intelligenceCopy}=await import("../src/lib/tractor-intelligence-i18n.ts");
 const locales=["en","tr","zh","hi","pt-br","fr","de","ru","ja","es"];
 const source=readFileSync(new URL("../src/components/TractorResearchTools.astro",import.meta.url),"utf8");
 assert.match(source,/labels:Object\.fromEntries\(keys\.map\(key=>\[key,c\[key\]\]\)\)/);
 assert.match(source,/const thresholdFmt=new Intl\.NumberFormat\(root\.dataset\.locale\|\|'en',\{maximumSignificantDigits:17\}\)/);
 assert.match(source,/criteria\.limit\+': '\+thresholdFmt\.format\(limit\)/);
 assert.match(source,/metric\?thresholdFmt\.format\(metric\.value\):/);
 for(const lang of locales){
  const fmt=new Intl.NumberFormat(lang,{maximumSignificantDigits:17});
  const oldFmt=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
  assert.equal(oldFmt.format(100.001),oldFmt.format(100.002));
  assert.notEqual(fmt.format(100.001),fmt.format(100.002));
  assert.notEqual(fmt.format(100.00000000000001),fmt.format(100));
  const labels=intelligenceCopy(lang);
  for(const key of ["power","width","height","wheelbase"])assert.ok(labels[key].trim());
 }
 const metrics={power:{value:100.001},width:{value:2000.002},height:null,wheelbase:null};
 assert.equal(classify(metrics,{power:100.002}),"fail");
 assert.equal(classify(metrics,{power:100.001}),"pass");
 assert.equal(classify(metrics,{width:2000.001}),"fail");
 assert.equal(classify(metrics,{width:2000.002}),"pass");
 assert.equal(classify(metrics,{height:2000}),"unknownEvidence");
});


test("compiled public evidence search preserves literal multi-language matches and input bounds",async()=>{
 const {compilePublicSearch,publicSearchMatches}=await import("../src/lib/project-public-search.mjs");
 const {normalizeModelSearch}=await import("../src/lib/farm-model-search.mjs");
 const rows=["İş makinesi 5100 GS ölçüm","ガイド 5100 GS","डीजल 5200","柴油 5100","Tracteur économie 5200","München 5100","Трактор 5100","Trator revisão 5100","Tractor guía 5200","Tractor guide 5100"].map(normalizeModelSearch);
 const cases=[["",10],["5100",7],["is makinesi 5100",1],["ガイド",1],["डीजल",1],["柴油",1],["economie",1],["munchen",1],["трактор",1],["revisao",1],["guia",1],["guide",1],["5200 5100",0],["[.*]",0],["a".repeat(161),0],[null,0]];
 for(const [query,count] of cases){
  const matcher=compilePublicSearch(query);
  assert.equal(rows.filter(matcher).length,count,String(query));
  assert.deepEqual(rows.map(matcher),rows.map(key=>publicSearchMatches(key,query)));
 }
 const one=compilePublicSearch("5100");
 assert.equal(Array.from({length:1000},(_,i)=>rows[i%rows.length]).filter(one).length,700);
 assert.equal(rows.length,10);
});
