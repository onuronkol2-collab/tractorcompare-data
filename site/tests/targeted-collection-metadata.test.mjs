import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {LOCALES,LOCALE_TAGS} from "../src/lib/locales.ts";
import {brandDirectoryText} from "../src/lib/brand-directory-i18n.ts";
import {BRAND_DISCOVERY_PILOTS} from "../src/lib/brand-discovery-pilot.mjs";
import {brandCollectionSearchDescription} from "../src/lib/brand-collection-search-description.ts";
import {fieldLabSearchDescription} from "../src/lib/field-lab/seo.mjs";

test("existing brand metadata is shortened only when needed and retains exact identity and count in all locales",()=>{
 let shortened=0,unchanged=0;
 for(const {name} of BRAND_DISCOVERY_PILOTS)for(const lang of LOCALES)for(const count of [10,99,495,1234]){
  const c=brandDirectoryText(lang),identity=name+" — "+new Intl.NumberFormat(LOCALE_TAGS[lang]).format(count)+" "+c[3]+". ";
  const original=identity+c[1],actual=brandCollectionSearchDescription(lang,name,count);
  assert.ok(actual.startsWith(identity),lang+" "+name);
  if(original.length<=160){assert.equal(actual,original);unchanged++}
  else{assert.ok(actual.length<original.length);assert.ok(actual.length<=160,lang+" "+name+" "+actual.length);shortened++}
 }
 assert.ok(shortened>0&&unchanged>0);
 const full="Exact manufacturer "+"Long ".repeat(40);
 assert.ok(brandCollectionSearchDescription("en",full,15).startsWith(full+" — 15 "));
});
test("German Field Lab metadata preserves all existing subjects; unrelated and future copy stays unchanged",()=>{
 const copy=JSON.parse(readFileSync(new URL("../src/lib/field-lab/copy.json",import.meta.url),"utf8"));
 for(const lang of LOCALES){
  const original=copy[lang].intro+" "+copy[lang].pIntro;
  const actual=fieldLabSearchDescription(lang,copy[lang]);
  if(lang==="de"){
   assert.ok(original.length>160);
   assert.ok(actual.length<=160);
   for(const term of ["Dieselbedarf","Markenauflösung","Einsatz","Modellname","weitere Namen","Prüfbericht"])assert.ok(actual.includes(term),term);
  }else assert.equal(actual,original);
 }
 const edited={...copy.de,intro:copy.de.intro+" Neue redaktionelle Information."};
 assert.equal(fieldLabSearchDescription("de",edited),edited.intro+" "+edited.pIntro);
});
test("brand metadata and schema share the same description; Field Lab visible copy is not replaced",()=>{
 const brand=readFileSync(new URL("../src/components/BrandDiscovery.astro",import.meta.url),"utf8");
 assert.match(brand,/const description=brandCollectionSearchDescription\(lang,name,models\.length\)/);
 assert.match(brand,/name:title,description,url:/);
 assert.match(brand,/description=\{description\}/);
 assert.match(brand,/\{copy\.scope\}/);
 const field=readFileSync(new URL("../src/pages/[...locale]/field-lab/index.astro",import.meta.url),"utf8");
 assert.match(field,/description=\{fieldLabSearchDescription\(lang,c\)\}/);
 assert.match(field,/labView\(c,farmLabels\[lang\],lang,/);
});
