import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compareOwnershipAlternatives as compare,ownershipCostBreakdown} from '../src/lib/ownership-alternatives.mjs';
const left={purchase:60000,resale:35000,annualFixed:3000,annualHours:400,fuelPerHour:8,fuelPrice:1,otherPerHour:10};
const right={purchase:80000,resale:45000,annualFixed:3000,annualHours:300,fuelPerHour:10,fuelPrice:1,otherPerHour:10};
const input={years:5,annualWorkload:100,sameWork:true,lowFactor:.5,highFactor:2,left,right};
test('central same-output estimate and units',()=>{const x=compare(input);assert.equal(x.left.annualCost,15200);assert.equal(x.right.annualCost,16000);assert.equal(x.scenarios[1].difference,800);assert.equal(x.scenarios[1].perWorkloadLeft,152);assert.equal(x.left.periodCost,76000);});
test('crossing is workload scale, not equal engine hours',()=>{const x=compare(input);assert.equal(x.crossing,5/3);assert.equal(x.crossingState,'within-range');assert.equal(x.scenarios[2].difference,-400);});
test('missing resale is not silently zero',()=>{const x=compare({...input,left:{...left,resale:null}});assert.equal(x.blocked,'missing-input');assert.deepEqual(x.left.missing,['resale']);assert.equal(x.left.annualCost,null);assert.deepEqual(x.scenarios,[]);});
test('unconfirmed equivalent work blocks comparison',()=>assert.equal(compare({...input,sameWork:false}).blocked,'different-work'));
test('no workload denominator still permits annual same-work comparison',()=>assert.equal(compare({...input,annualWorkload:null}).scenarios[1].perWorkloadLeft,null));
test('physical annual hour ceiling blocks infeasible scenario only',()=>{const x=compare({...input,left:{...left,annualHours:5000}});assert.equal(x.scenarios[2].feasible,false);assert.equal(x.scenarios[1].feasible,true);});
test('same alternatives are identical at any scale',()=>{const x=compare({...input,right:left});assert.equal(x.crossingState,'equal-all');assert.equal(x.scenarios[1].difference,0);});
test('invalid, missing, or coerced numeric values rejected',()=>{for(const v of [undefined,'1',NaN,Infinity,-1])assert.throws(()=>compare({...input,left:{...left,fuelPrice:v}}),RangeError);});
test('resale above purchase allowed in pure engine only as explicit input',()=>{const x=compare({...input,left:{...left,resale:70000}});assert.equal(x.left.annualFixed,1000);});
test('out of range crossing is not published as a usable break-even',()=>{const x=compare({...input,highFactor:1.2});assert.equal(x.crossing,null);assert.equal(x.crossingState,'outside-range');});
const read=path=>readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
test('all ten UI locales complete; no unmasked values or named controls sent to URL',()=>{
 const copy=JSON.parse(read('lib/ownership-alternatives-copy.json'));
 assert.deepEqual(Object.keys(copy).sort(),['en','tr','zh','hi','pt-br','fr','de','ru','ja','es'].sort());
 for(const values of Object.values(copy)){assert.equal(values.length,18);assert.ok(values.every(s=>typeof s==='string'&&s.trim()));}
 const ui=read('components/FarmOwnershipAlternatives.astro');
 assert.match(ui,/data-ownership-alternatives data-clarity-mask="true"/);
 assert.match(ui,/data-alt-controls disabled/);
 assert.match(ui,/event.preventDefault\(\);clear\(\)/);
 assert.match(ui,/form.checkValidity\(\)/);
 assert.match(ui,/m.resale>m.purchase/);
 assert.doesNotMatch(ui,/\b(?:fetch|localStorage|sessionStorage|sendBeacon|dispatchEvent)\b/);
 assert.doesNotMatch(ui,/<input[^>]*\bname=/);
 assert.match(read('components/FarmCost.astro'),/<FarmOwnershipAlternatives lang=\{lang\} \/>/);
 assert.match(read('lib/language-route-state.mjs'),/"#farm-ownership-alternatives"/);
});

test("equivalent-work cost decomposition reconciles annual and ownership-period costs",()=>{
 const result=ownershipCostBreakdown(input);
 assert.deepEqual(result.left,{annualHours:400,annualFuelLitres:3200,annualDepreciation:5000,annualFixedCash:3000,annualFuel:3200,annualOther:4000,annualTotal:15200,periodTotal:76000});
 assert.deepEqual(result.right,{annualHours:300,annualFuelLitres:3000,annualDepreciation:7000,annualFixedCash:3000,annualFuel:3000,annualOther:3000,annualTotal:16000,periodTotal:80000});
 assert.equal(result.difference.annualTotal,800);assert.equal(result.difference.periodTotal,4000);assert.equal(result.difference.annualFuelLitres,-200);
 assert.equal(ownershipCostBreakdown({...input,sameWork:false}),null);
 assert.equal(ownershipCostBreakdown({...input,left:{...left,resale:null}}),null);
});

 test("equal-cost crossing gives annual machine hours and the same optional work quantity",()=>{
 const x=compare(input);
 assert.ok(Math.abs(x.crossingDetails.annualHoursLeft-2000/3)<1e-9);
 assert.equal(x.crossingDetails.annualHoursRight,500);
 assert.ok(Math.abs(x.crossingDetails.annualWorkload-500/3)<1e-9);
 assert.equal(compare({...input,annualWorkload:null}).crossingDetails.annualWorkload,null);
 assert.equal(compare({...input,highFactor:1.2}).crossingDetails,null);
 assert.equal(compare({...input,right:left}).crossingDetails,null);
 assert.equal(compare({...input,sameWork:false}).feasibleLimit,null);
 });
 test("infeasible scenario identifies actual limiting side and never displays partial costs",()=>{
 const x=compare({...input,right:{...right,annualHours:5000}});
 assert.equal(x.feasibleLimit,8760/5000);assert.deepEqual(x.scenarios[2].infeasibleSides,["right"]);
 assert.equal(x.scenarios[2].left,null);assert.equal(x.scenarios[2].right,null);assert.equal(x.scenarios[2].difference,null);
 assert.deepEqual(x.scenarios[1].infeasibleSides,[]);
 assert.deepEqual(compare({...input,left:{...left,annualHours:5000},right:{...right,annualHours:5000}}).scenarios[2].infeasibleSides,["left","right"]);
 const exact=compare({...input,highFactor:8760/5000,right:{...right,annualHours:5000}});
 assert.equal(exact.scenarios[2].feasible,true);
 });
