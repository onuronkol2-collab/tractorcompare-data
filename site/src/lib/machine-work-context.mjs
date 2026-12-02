import {validMachine,validMeter,serviceRemaining} from "./machinery.mjs";
import {readJobsStrict,totals} from "./field-log.mjs";
import {readEntries} from "./farm-planner.mjs";
/** Exact saved identity only. Damaged sections remain unknown independently. */
export function machineWorkContext(machine,jobs,planner){
 if(!validMachine(machine))throw Error("invalid machine");
 const work=jobs===null?null:readJobsStrict(JSON.stringify(jobs)).filter(j=>j.machineId===machine.id);
 const tasks=planner===null?null:readEntries(JSON.stringify(planner)).filter(e=>e.machineId===machine.id&&e.kind==="maintenance"&&!e.done).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
 return {work:work===null?null:{count:work.length,...totals(work)},maintenance:tasks===null?null:{count:tasks.length,next:tasks[0]??null}};
}
/** Only a hypothetical extension of the user's current meter. Never mutates it. */
export function machineServiceScenario(machine,additionalHours){
 if(!validMachine(machine)||typeof additionalHours!=="number"||!Number.isFinite(additionalHours)||additionalHours<0||additionalHours>8760||!validMeter(machine.meter+additionalHours))throw Error("invalid planned hours");
 return {projectedMeter:machine.meter+additionalHours,remainingNow:serviceRemaining(machine),remainingAfter:machine.target===null?null:machine.target-(machine.meter+additionalHours)};
}
