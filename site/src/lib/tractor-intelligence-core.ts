// Browser-safe, pure research and scenario calculations. No network or catalog imports.
export type ThresholdKey='power'|'width'|'height'|'wheelbase';
export type Thresholds=Partial<Record<ThresholdKey,number>>;
export function classify(metrics:Record<ThresholdKey,{value:number}|null>,limits:Thresholds):'pass'|'fail'|'unknownEvidence'{
  let unknown=false, active=0;
  const keys:readonly string[]=['power','width','height','wheelbase'];
  const supplied=Object.keys(limits) as ThresholdKey[];
  if(supplied.some(k=>!keys.includes(k)||(limits[k]!==undefined&&(!Number.isFinite(limits[k])||limits[k]!<=0))))return 'unknownEvidence';
  for(const k of supplied){
    const limit=limits[k];if(limit===undefined)continue;
    active++;
    if(!Number.isFinite(limit)||limit<=0)return 'unknownEvidence';
    const m=metrics[k];if(!m||!Number.isFinite(m.value)||m.value<=0){unknown=true;continue;}
    if(k==='power'?m.value<limit:m.value>limit)return 'fail';
  }
  return unknown||active===0?'unknownEvidence':'pass';
}

export function investmentScenario(jobs:{area:number;litresSavedPerHa:number}[],price:number,investment:number,other:number){
  if(!jobs.length||jobs.length>6||jobs.some(j=>!Number.isFinite(j.area)||j.area<0||j.area>1e7||!Number.isFinite(j.litresSavedPerHa)||Math.abs(j.litresSavedPerHa)>10000)||![price,investment,other].every(Number.isFinite)||price<0||price>1e9||investment<0||investment>1e15||Math.abs(other)>1e15)return null;
  const annualLitres=jobs.reduce((sum,j)=>sum+j.area*j.litresSavedPerHa,0);
  const annualSavings=annualLitres*price+other, fiveYear=annualSavings*5-investment;
  if(![annualLitres,annualSavings,fiveYear].every(Number.isFinite))return null;
  const payback=annualSavings>0?investment/annualSavings:null;
  return {annualLitres,annualSavings,payback:payback!==null&&Number.isFinite(payback)?payback:null,fiveYear};
}
