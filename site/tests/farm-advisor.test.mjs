import test from "node:test";
import assert from "node:assert/strict";
import {
  AREA_SQM, COUNTRY_AREA_UNITS, areaToHectares, horsepowerScreening,
  recommendTractors, supportedMarketCountry, FARM_IMPLEMENT_TYPES,
} from "../src/lib/farm-advisor.ts";
import { MARKET_PRICES, matchingPrice, formatMarketPriceRange } from "../src/lib/market-prices.ts";
import { advisorText, advisorTranslationIssues } from "../src/lib/advisor-i18n.ts";
import { LOCALES } from "../src/lib/locales.ts";

test("area conversions are exact for metric, acre, Chinese mu, Japanese tan", () => {
  assert.equal(areaToHectares(50,"dekar"), 5);
  assert.equal(areaToHectares(50000,"m2"), 5);
  assert.equal(areaToHectares(5,"hectare"), 5);
  assert.ok(Math.abs(areaToHectares(1,"acre")-0.40468564224)<1e-11);
  assert.ok(Math.abs(areaToHectares(15,"mu")-1)<1e-11);
  assert.ok(Math.abs(areaToHectares(1,"tan")-0.099173553719)<1e-12);
  assert.equal(COUNTRY_AREA_UNITS.TR,"dekar");
  assert.equal(COUNTRY_AREA_UNITS.CN,"mu");
  assert.equal(COUNTRY_AREA_UNITS.JP,"tan");
  assert.equal(COUNTRY_AREA_UNITS.IN,"acre");
  assert.equal(supportedMarketCountry("ZZ"),null);
  assert.equal(AREA_SQM.bigha,undefined); // Varies by state, never guess.
  assert.throws(()=>areaToHectares(0,"hectare"));
  assert.throws(()=>areaToHectares(-3,"dekar"));
});

const farm = {
  country:"TR", hectares:5, crop:"grain", soil:"medium",
  terrain:"flat", operation:"general", implement:"medium",
  trailer:"none", annualHours:200, budget:null, condition:"either",
  servicePriority:true,
};

test("workload changes initial power screening for the same field size",()=>{
  const base=horsepowerScreening(farm);
  const hard=horsepowerScreening({...farm,terrain:"steep",soil:"heavy",implement:"heavy",trailer:"heavy"});
  assert.ok(hard.min>base.min);
  assert.ok(hard.max>base.max);
  assert.ok(base.max>base.min);
  assert.throws(()=>horsepowerScreening({...farm,annualHours:10000}));
});

const tractors = [
  {tractor_id:"tr",slug:"nh",brand_name:"New Holland",model_name:"T5.110",
    variant:"Bluemaster MasterDrive",market:"Turkey",model_year:2026,horsepower:110},
  {tractor_id:"in",slug:"swaraj",brand_name:"Swaraj",model_name:"735 FE",
    variant:null,market:"India",model_year:null,horsepower:40},
  {tractor_id:"unknown",slug:"unknown",brand_name:"Example",model_name:"A",
    variant:null,market:"global",model_year:null,horsepower:48},
  {tractor_id:"not-power",slug:"np",brand_name:"Example",model_name:"B",
    variant:null,market:"global",model_year:null,horsepower:null},
];

test("official price never leaks across variants, markets or countries",()=>{
  const found=matchingPrice(tractors[0],"TR");
  assert.equal(found?.min,6464891);
  assert.equal(found?.max,6464891);
  assert.equal(found?.taxBasis,"included");
  assert.equal(matchingPrice(tractors[0],"US"),null);
  assert.equal(matchingPrice({...tractors[0],variant:"Bluemaster"},"TR"),null);
  assert.equal(matchingPrice({...tractors[0],market:"South Africa"},"TR"),null);
  assert.equal(matchingPrice({...tractors[0],model_year:2025},"TR"),null);
  assert.ok(formatMarketPriceRange(found,"tr-TR").includes("6.464.891"));
  assert.equal(MARKET_PRICES.every(p=>p.sourceUrl.startsWith("https:")),true);
});

test("Indian aggregator evidence remains recorded but cannot price an uncertain variant or year",()=>{
  const evidence=MARKET_PRICES.find(p=>p.brand==="Swaraj"&&p.model==="735 FE"&&p.country==="IN");
  assert.equal(evidence?.min,583000);
  assert.equal(evidence?.max,618000);
  assert.equal(evidence?.quoteKind,"aggregator_range");
  assert.equal(matchingPrice(tractors[1],"IN"),null);
  assert.equal(matchingPrice({...tractors[1],variant:"4WD deluxe",model_year:2026},"IN"),null);
  assert.equal(matchingPrice({...tractors[1],market:"India",model_year:2026},"IN"),null);
});

test("published catalog input is respected, foreign market records excluded",()=>{
  const choices=recommendTractors(tractors,farm,5);
  assert.equal(choices.some(m=>m.tractor.tractor_id==="in"),false);
  assert.equal(choices.some(m=>m.tractor.tractor_id==="not-power"),false);
  assert.equal(choices.some(m=>m.tractor.tractor_id==="unknown"),true);
  const withBudget=recommendTractors(tractors,{...farm,budget:1000000},5);
  assert.equal(withBudget.find(m=>m.tractor.tractor_id==="tr")?.priceFit,"over_budget");
  const overseas=recommendTractors(tractors,{...farm,country:"US"},5);
  assert.equal(overseas.some(m=>m.tractor.tractor_id==="tr"),false);
});

test("personalized candidate shortlist is capped at five published matching-market records",()=>{
  const many=Array.from({length:9},(_,i)=>({
    tractor_id:"tr-"+i,slug:"tr-"+i,brand_name:"Fixture",
    model_name:"Model "+i,variant:null,market:"Turkey",model_year:2026,
    horsepower:55+i,
  }));
  const shortlist=recommendTractors(many,farm,5);
  assert.equal(shortlist.length,5);
  assert.equal(new Set(shortlist.map(m=>m.tractor.tractor_id)).size,5);
  assert.ok(shortlist.every(m=>m.marketFit==="matched"));
  assert.ok(shortlist.every(m=>m.powerFit==="within"||m.powerFit==="near"));
  assert.equal(recommendTractors(many.slice(0,3),farm,5).length,3);
});

test("shortlist rationale labels are present across ten locales without claims of proven equipment fit",()=>{
  const keys=["whyTitle","whyPowerWithin","whyPowerOutside","whyMarket","whyBudget","compareAction"];
  for(const locale of LOCALES){
    for(const key of keys) assert.ok(advisorText(locale,key).trim().length>5,locale+"/"+key);
  }
  assert.match(advisorText("tr","whyBudget"),/alt sınırı/);
  assert.match(advisorText("tr","whyPowerOutside"),/dışında/);
  assert.match(advisorText("en","whyMarket"),/stock is not confirmed/);
});

test("all advisor labels exist in all ten supported languages",()=>{
  assert.deepEqual(advisorTranslationIssues(),[]);
  for (const lang of LOCALES) {
    for(const key of ["nav","heading","country","area","budget","priceUnknown","guideWarning","bigha"]){
      assert.ok(advisorText(lang,key).length>1);
    }
  }
});

test("equipment choices include plow and laser land levelling", () => {
  assert.ok(FARM_IMPLEMENT_TYPES.includes("plow"));
  assert.ok(FARM_IMPLEMENT_TYPES.includes("laser_leveler"));
  assert.ok(FARM_IMPLEMENT_TYPES.includes("rotavator"));
  assert.ok(FARM_IMPLEMENT_TYPES.includes("disc_harrow"));
  assert.ok(FARM_IMPLEMENT_TYPES.includes("seeder"));
});

test("implement demand screens hardest tool, without stacking different tasks", () => {
  const plow = horsepowerScreening({
    ...farm, implement:"light", implements:["plow"], plowBodies:3,
  });
  const plowAndBaler = horsepowerScreening({
    ...farm, implement:"light", implements:["plow","baler"], plowBodies:3,
  });
  assert.equal(plow.min, plowAndBaler.min);
  assert.equal(plow.max, plowAndBaler.max);
  const widerPlow = horsepowerScreening({
    ...farm, implement:"light", implements:["plow"], plowBodies:5,
  });
  assert.ok(widerPlow.min > plow.min);
  assert.ok(widerPlow.max > plow.max);
});

test("laser land leveller asks for extra manufacturer verification, with width sensitivity",()=>{
  const narrow=horsepowerScreening({
    ...farm,implement:"light",implements:["laser_leveler"],laserWidthMeters:3.5,
  });
  const wide=horsepowerScreening({
    ...farm,implement:"light",implements:["laser_leveler"],laserWidthMeters:6,
  });
  assert.ok(narrow.min >= 70);
  assert.ok(wide.max >= narrow.max);
  assert.ok(wide.reasons.includes("laser_requires_manual_verification"));
  assert.throws(() => horsepowerScreening({
    ...farm,implements:["laser_leveler"],laserWidthMeters:100,
  }));
  assert.throws(() => horsepowerScreening({
    ...farm,implements:["made_up_implement"],
  }));
});

test("new equipment and clean-result labels are translated across ten locales",()=>{
  for (const locale of LOCALES) {
    for(const key of ["stepLand","stepEquipment","stepDetails","equipmentHelp",
      "researchResults","resultsExplanation","modelDetails","laserCaution",
      "plowCaution","ptoCaution","plowBodies","laserWidth"]){
      assert.ok(advisorText(locale,key).trim().length>2, locale+"/"+key);
    }
    for(const kind of FARM_IMPLEMENT_TYPES) {
      assert.ok(advisorText(locale,"imp_"+kind).trim().length>=1,locale+"/"+kind);
    }
  }
});

test("2026 country list ranges remain scoped to exact variants and tax basis", () => {
  const nh={brand_name:"New Holland",model_name:"T5.110",
    variant:"Dual Command", market:"Turkey",model_year:2026};
  const quote=matchingPrice(nh,"TR");
  assert.equal(quote?.min,6610095);
  assert.equal(quote?.max,6686197);
  assert.equal(quote?.taxBasis,"included");
  assert.equal(quote?.quoteKind,"manufacturer_msrp");
  assert.equal(matchingPrice({...nh,variant:"Bluemaster MasterDrive"},"TR")?.min,6464891);
  assert.equal(matchingPrice({...nh,variant:"Dual Command LE"},"TR"),null);
  assert.equal(matchingPrice({...nh,model_year:2024},"TR"),null);
  assert.equal(matchingPrice({...nh,model_year:null},"TR"),null);
  assert.equal(matchingPrice({...nh,market:null},"TR"),null);
  assert.equal(matchingPrice({...nh,market:"South Africa"},"TR"),null);
  const basak={brand_name:"Başak Traktör",model_name:"5120",variant:null,
    market:"global",model_year:null};
  const evidence=MARKET_PRICES.find(p=>p.brand==="Başak Traktör"&&p.model==="5120"&&p.country==="TR");
  assert.equal(evidence?.min,5099345);
  assert.equal(evidence?.max,5114548);
  assert.equal(matchingPrice(basak,"TR"),null);
  assert.equal(matchingPrice({...basak,market:"Turkey",model_year:2026},"TR"),null);
  assert.equal(matchingPrice({...basak,variant:"unknown overseas trim"},"TR"),null);
  assert.equal(matchingPrice({...basak,model_name:"2075 BK"},"TR"),null);
  assert.equal(matchingPrice(basak,"DE"),null);
});

// Descriptive market labels are not a free-text region search: only audited
// labels already present in published source records may expand a region.
// Unknown and unsupported countries must not leak into other countries.
test("published market provenance aliases remain country-bound and never imply stock",()=>{
  const base={tractor_id:"qualified",slug:"q",brand_name:"Market Test",
    model_name:"Verified",variant:null,model_year:2026,horsepower:82};
  const choose=(market,country)=>recommendTractors([{...base,market}],{...farm,country},5);
  for(const market of ["Europe / UK 2025 manufacturer brochure",
    "Europe / Valtra 2025–26 manufacturer documents",
    "Europe (manufacturer Stage V 04/2025)"]){
    assert.equal(choose(market,"DE")[0]?.marketFit,"matched",market);
    assert.equal(choose(market,"US").length,0,market);
    assert.equal(choose(market,"TR").length,0,market);
  }
  for(const market of ["Turkey","Turkey (manufacturer YT3 model table)"]){
    assert.equal(choose(market,"TR")[0]?.marketFit,"matched",market);
    assert.equal(choose(market,"DE").length,0,market);
  }
  assert.equal(choose("India (Swaraj Target manufacturer data)","IN")[0]?.marketFit,"matched");
  assert.equal(choose("India (Swaraj Target manufacturer data)","TR").length,0);
  assert.equal(choose("North America (2022 OEM YM datasheet; Turkey marketing class separately)","US")[0]?.marketFit,"matched");
  assert.equal(choose("North America (2022 OEM YM datasheet; Turkey marketing class separately)","TR").length,0,
    "Mentioning Turkey in an American OEM note MUST NOT imply Turkish market compatibility");
  assert.equal(choose("Europe / Turkey (manufacturer 09/2023)","TR")[0]?.marketFit,"matched");
  assert.equal(choose("Europe / Turkey (manufacturer 09/2023)","FR")[0]?.marketFit,"matched");
  assert.equal(choose("Europe / Turkey (manufacturer 09/2023)","IN").length,0);
  for(const market of ["International (2025 brochure)",
    "International (Stage V specification)","International (STEYR 2025 brochure)",
    "International (2026 manufacturer brochure)","International (ISEKI global catalogue)"]){
    assert.equal(choose(market,"TR")[0]?.marketFit,"unknown",
      "International remains an unverified market, never a guaranteed country match");
  }
  for(const market of ["Unspecified (historical catalogue)","Italy","United Kingdom",
    "Europe (USA only)","North America export to Turkey", "South Africa"]){
    assert.equal(choose(market,"TR").length,0,market);
  }
});


test("bounded recommendations preserve the full ranking, exact observations and ties",()=>{
 const many=Array.from({length:1200},(_,i)=>({
  ...tractors[0],tractor_id:"fixture-"+i,slug:"fixture-"+i,
  brand_name:["New Holland","Başak","Example","Swaraj"][i%4],
  model_name:i%4===0?"T5.110":"Fixture "+i,
  horsepower:i%23===0?null:45+i%90,
  market:["Turkey","global","India","Europe / Turkey (manufacturer 09/2023)",null,"South Africa"][i%6]
 }));
 many.push(...tractors);
 const before=JSON.stringify(many);
 for(const country of ["TR","IN","US","FR","JP"])for(const condition of ["either","new","used"]){
  const input={...farm,country,condition,budget:6500000};
  const all=recommendTractors(many,input,Infinity);
  for(const k of [1,5,8,16,32,33,5.8,0,-2,NaN]){
   assert.deepEqual(recommendTractors(many,input,k),all.slice(0,Math.max(0,k)),country+" "+condition+" "+k);
  }
 }
 assert.equal(JSON.stringify(many),before);
 const ties=Array.from({length:50},(_,i)=>({...tractors[2],tractor_id:"tie-"+i}));
 assert.deepEqual(recommendTractors(ties,farm,5).map(x=>x.tractor),ties.slice(0,5));
 assert.throws(()=>recommendTractors(many,{...farm,hectares:0},0));
});
