import test from "node:test";
import assert from "node:assert/strict";
import {effectiveResources,validateBrowserWorkers} from "../scripts/browser-ci-workers.mjs";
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
