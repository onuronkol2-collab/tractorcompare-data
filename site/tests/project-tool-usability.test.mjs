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
 assert.doesNotMatch(css,/display:\s*none|overflow:\s*hidden/);
});
