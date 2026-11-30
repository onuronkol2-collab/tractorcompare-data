import { pairs, reportBase } from "../fuel-decision/pairs.mjs";

// Page 1 of DLG 7565, 7566, 7582 and 7583 respectively.
// Rates refer to the published PowerMix cycles, with the 40 km/h haul capacity.
export const trials = [
  { id:"7565", pair:"t7", side:"a", boost:166, areaRate:7.9, roadRate:4.1, haulRate:932 },
  { id:"7566", pair:"t7", side:"b", boost:166, areaRate:8.1, roadRate:3.6, haulRate:956 },
  { id:"7582", pair:"mf8s", side:"a", boost:210, areaRate:10, roadRate:4.2, haulRate:996 },
  { id:"7583", pair:"mf8s", side:"b", boost:210, areaRate:9.9, roadRate:3.9, haulRate:984 },
].map(t=>({...t,...pairs[t.pair][t.side], model:pairs[t.pair].label}));

export const rounds = [
  ["7565","field"],["7583","road"],["7566","field"],["7582","road"],
  ["7583","field"],["7565","road"],["7582","field"],["7566","road"],
].map(([id,cycle])=>({key:id+"-"+cycle,cycle,trial:trials.find(t=>t.id===id)}));

export function weekRound(time=Date.now()){
  const weeks=Math.floor((time-Date.UTC(2026,10,30))/604800000);
  return rounds[((weeks%rounds.length)+rounds.length)%rounds.length];
}

export function workTotals(trial,area,haul){
  return {litres:area*trial.rate+haul*trial.roadRate/100,hours:area/trial.areaRate+haul/trial.haulRate};
}

export const sourceURL=t=>reportBase+t.pdf;

const fiatSources="https://www.tractordata.com/farm-tractors/010/2/8/";
export const passports = [
  ["G170","8670","1649","10286-fiat-g170-tests","https://digitalcommons.unl.edu/tractormuseumlit/2769/"],
  ["G190","8770","1648","10287-fiat-g190-tests",reportBase+"NHolland-8770_Powershift-Nr1648_1_1997-englisch.pdf"],
  ["G210","8870","1647","10288-fiat-g210-tests",reportBase+"NHolland-8870_Powershift-Nr1647_1_1997-englisch.pdf"],
  ["G240","8970","1646","10289-fiat-g240-tests",reportBase+"NHolland-8970_Powershift-Nr1646_1-1997-englisch.pdf"],
].map(([g,n,number,source,report])=>({
  id:g.toLowerCase(),names:["Fiat "+g,"Ford "+n,"New Holland "+n],
  extra:["Fiatagri "+g,"New Holland "+g],number,fiatYears:"1993–2002",
  source:fiatSources+source+".html",report,
}));
passports.push({id:"mf8670",names:["Massey Ferguson 8670"],extra:["MF 8670"],number:"S869",
  reportYear:"2012",source:"https://digitalcommons.unl.edu/tractormuseumlit/3056/",report:"https://digitalcommons.unl.edu/tractormuseumlit/3056/"});
const normal=s=>s.normalize("NFKD").toLowerCase().replace(/\p{M}+/gu,"").replaceAll("ı","i").replace(/[\s.\-–/]+/g,"");
export function lookup(query){
  const q=normal(query);
  return passports.filter(p=>[...p.names,...p.extra,p.number,...(p.fiatYears?["OECD "+p.number]:[])].some(name=>normal(name).includes(q)));
}
