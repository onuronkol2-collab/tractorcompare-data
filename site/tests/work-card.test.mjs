import test from "node:test";import assert from "node:assert/strict";import {makeWorkCard,parseWorkCard,compareCards,cardRates,cardRelativeDifferences} from "../src/lib/work-card.mjs";
const job={id:"private-machine",machineId:"secret",date:"2026-12-01",kind:"seed",area:2,fuel:8,hours:1};
test("work cards expose only selected operation totals without identifiers",()=>{const c=makeWorkCard([job,{...job,kind:"plough"}],"seed");assert.deepEqual(c,{format:"tractorvs-work-card",version:1,kind:"seed",count:1,area:2,fuel:8,hours:1});assert.equal(makeWorkCard([job],"harrow"),null);assert.deepEqual(parseWorkCard(JSON.stringify(c)),c);assert.throws(()=>parseWorkCard(JSON.stringify({...c,machineId:"secret"})));assert.throws(()=>parseWorkCard(JSON.stringify({...c,hours:0})));assert.throws(()=>parseWorkCard("x".repeat(4097)))});
test("comparison requires identical operation and uses actual weighted rates",()=>{const a=makeWorkCard([job,{...job,id:"b",area:8,fuel:72,hours:3}],"seed"),b=makeWorkCard([job],"seed");assert.deepEqual(cardRates(a),{fuelPerArea:8,areaPerHour:2.5,fuelPerHour:20});assert.deepEqual(compareCards(a,b).difference,{fuelPerArea:4,areaPerHour:0.5,fuelPerHour:12});assert.equal(compareCards(a,{...b,kind:"plough"}),null)});

test("relative differences retain direction and do not divide by a zero baseline",()=>{
 const a=makeWorkCard([job],"seed"),b=makeWorkCard([{...job,fuel:16}],"seed"),zero=makeWorkCard([{...job,fuel:0}],"seed");
 assert.deepEqual(cardRelativeDifferences(a,b),{fuelPerArea:-0.5,areaPerHour:0,fuelPerHour:-0.5});
 assert.deepEqual(cardRelativeDifferences(a,zero),{fuelPerArea:null,areaPerHour:0,fuelPerHour:null});
 assert.equal(cardRelativeDifferences(a,{...b,kind:"plough"}),null);
});
