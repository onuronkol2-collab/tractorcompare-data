import {availableParallelism,totalmem} from "node:os";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const GiB=1024**3;
export function effectiveResources({cpu,memory,cpuMax,memoryMax}){
 if(!Number.isSafeInteger(cpu)||cpu<1||!Number.isSafeInteger(memory)||memory<1)throw Error("Invalid runner resources");
 const quota=/^(\d+) (\d+)$/.exec(String(cpuMax??"").trim());
 if(quota&&Number(quota[2])>0)cpu=Math.min(cpu,Number(quota[1])/Number(quota[2]));
 if(/^\d+$/.test(String(memoryMax??"").trim()))memory=Math.min(memory,Number(memoryMax));
 return {cpu,memory};
}
export function validateBenchmarkSelection(raw,mode,event){
 if(!["2","3","4"].includes(raw)||!["baseline","verified-preflight","official-container","webkit-container","ubuntu-mirror"].includes(mode))throw Error("Invalid benchmark selection");
 if(event!=="workflow_dispatch"&&(raw!=="2"||mode!=="baseline"))throw Error("Benchmark is manual only");
 if(raw!=="2"&&mode!=="baseline")throw Error("Change only one benchmark variable at a time");
}
export function validateBrowserWorkers(raw,resources){
 if(!["2","3","4"].includes(raw))throw Error("Unsupported browser worker count");
 const n=Number(raw);
 // Existing two-worker baseline is unchanged. Higher concurrency is an
 // explicit manual benchmark only; refuse instead of hiding resource pressure.
 if(n>2&&(!resources||!Number.isFinite(resources.cpu)||!Number.isFinite(resources.memory)||
     resources.cpu<n||resources.memory<n*2*GiB))throw Error("Insufficient CPU/RAM for requested benchmark workers");
 return n;
}
function optional(path){try{return readFileSync(path,"utf8")}catch{return null}}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const r=effectiveResources({cpu:availableParallelism(),memory:totalmem(),cpuMax:optional("/sys/fs/cgroup/cpu.max"),memoryMax:optional("/sys/fs/cgroup/memory.max")});
 validateBenchmarkSelection(process.argv[2],process.argv[3]??"baseline",process.env.GITHUB_EVENT_NAME);
 const n=validateBrowserWorkers(process.argv[2],r);
 console.log("Browser workers="+n+"; effective CPU="+r.cpu+"; memory GiB="+(r.memory/GiB).toFixed(2));
}
