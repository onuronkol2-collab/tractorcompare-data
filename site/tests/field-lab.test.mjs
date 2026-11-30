import test from "node:test";
import assert from "node:assert/strict";
import {lookup,rounds,trials,weekRound,workTotals} from "../src/lib/field-lab/evidence.mjs";
import {farmRate,validFarm} from "../src/lib/field-lab/farm.mjs";

test("eight weekly trials rotate on UTC Monday, including across a year boundary",()=>{
  const first=Date.UTC(2026,10,30), week=7*86400000;
  assert.equal(new Set(Array.from({length:8},(_,i)=>weekRound(first+i*week).key)).size,8);
  assert.equal(weekRound(first-1).key,rounds.at(-1).key);
  assert.equal(weekRound(first+8*week).key,rounds[0].key);
});
test("model numbers can match distinct manufacturers without merging their records",()=>{
  assert.equal(lookup("8670").length,2);
  assert.equal(lookup("FİAT G-170")[0].number,"1649");
  assert.equal(lookup("MF 8670")[0].number,"S869");
  assert.equal(lookup("8670A").length,0);
  assert.equal(lookup("OECD 1646")[0].names[0],"Fiat G240");
});
test("field and road diesel are converted independently before adding",()=>{
  const t=trials.find(t=>t.id==="7582");
  const r=workTotals(t,100,1000);
  assert.equal(r.litres,592);
  assert.equal(r.hours,100/10+1000/996);
});
test("farmer values travel in a separate, bounded schema and normalize across units",()=>{
  const trial={v:1,job:"disc",soil:"moist",depth:15,area:20,unit:"da",litres:12};
  assert.ok(validFarm(trial));assert.equal(farmRate(trial),6);
  assert.equal(farmRate({...trial,area:2,unit:"ha"}),6);
  for(const change of [{litres:Infinity},{unit:"constructor"},{area:0},{soil:"bogus"},{depth:151}])assert.equal(validFarm({...trial,...change}),false);
});
