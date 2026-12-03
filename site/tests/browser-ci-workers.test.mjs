import test from "node:test";
import assert from "node:assert/strict";
import {effectiveResources,validateBrowserWorkers,validateBenchmarkSelection} from "../scripts/browser-ci-workers.mjs";
const GiB=1024**3;
test("baseline stays at two; only explicit bounded benchmark counts accepted",()=>{
 assert.equal(validateBrowserWorkers("2",{cpu:2,memory:4*GiB}),2);
 assert.equal(validateBrowserWorkers("3",{cpu:4,memory:8*GiB}),3);
 assert.equal(validateBrowserWorkers("4",{cpu:4,memory:8*GiB}),4);
 for(const value of ["0","1","5","2.5","3; echo unsafe",undefined])assert.throws(()=>validateBrowserWorkers(value,{cpu:8,memory:16*GiB}),/Unsupported/);
});
test("cgroup limits prevent oversubscription even on a larger host",()=>{
 const limited=effectiveResources({cpu:8,memory:16*GiB,cpuMax:"200000 100000",memoryMax:String(4*GiB)});
 assert.deepEqual(limited,{cpu:2,memory:4*GiB});
 assert.throws(()=>validateBrowserWorkers("3",limited),/Insufficient/);
 assert.throws(()=>validateBrowserWorkers("4",{cpu:4,memory:6*GiB}),/Insufficient/);
 assert.equal(effectiveResources({cpu:4,memory:8*GiB,cpuMax:"max 100000",memoryMax:"max"}).cpu,4);
});


test("benchmark selection rejects mixed variables and nonmanual changes before installation",()=>{
 for(const [workers,mode,event] of [["3","verified-preflight","workflow_dispatch"],["3","baseline","pull_request"],["2","verified-preflight","schedule"],["5","baseline","workflow_dispatch"]])assert.throws(()=>validateBenchmarkSelection(workers,mode,event));
 for(const [workers,mode,event] of [["2","baseline","pull_request"],["2","verified-preflight","workflow_dispatch"],["4","baseline","workflow_dispatch"]])assert.doesNotThrow(()=>validateBenchmarkSelection(workers,mode,event));
});

test("official image is a manual single-variable experiment only",()=>{
 assert.doesNotThrow(()=>validateBenchmarkSelection("2","official-container","workflow_dispatch"));
 for(const [workers,event] of [["3","workflow_dispatch"],["4","workflow_dispatch"],["2","pull_request"],["2","schedule"]])assert.throws(()=>validateBenchmarkSelection(workers,"official-container",event));
});

test("targeted WebKit container also requires a manual two-worker experiment",()=>{
 assert.doesNotThrow(()=>validateBenchmarkSelection("2","webkit-container","workflow_dispatch"));
 for(const [workers,event] of [["3","workflow_dispatch"],["2","pull_request"],["2","schedule"]])assert.throws(()=>validateBenchmarkSelection(workers,"webkit-container",event));
});

test("canonical mirror experiment cannot change workers or automatic CI",()=>{
 assert.doesNotThrow(()=>validateBenchmarkSelection("2","ubuntu-mirror","workflow_dispatch"));
 for(const [workers,event] of [["3","workflow_dispatch"],["4","workflow_dispatch"],["2","pull_request"],["2","schedule"]])assert.throws(()=>validateBenchmarkSelection(workers,"ubuntu-mirror",event));
});
