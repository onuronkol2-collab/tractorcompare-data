import test from "node:test";
import assert from "node:assert/strict";
import {installBrowserWithVerifiedDeps} from "../scripts/browser-ci-install.mjs";
const base={engine:"webkit",mode:"baseline",event:"pull_request"};
test("default CI always invokes complete browser and OS dependency installation",()=>{
 const calls=[];
 assert.equal(installBrowserWithVerifiedDeps(base,args=>(calls.push(args),0)),"full-install");
 assert.deepEqual(calls,[["playwright","install","--with-deps","webkit"]]);
});
test("manual experiment omits redundant system install only after successful package dry-run",()=>{
 const calls=[];
 assert.equal(installBrowserWithVerifiedDeps({...base,mode:"verified-preflight",event:"workflow_dispatch"},args=>(calls.push(args),args[1]==="install-deps"?{status:0,stdout:"All system dependencies are installed.\n"}:0)),"verified-present");
 assert.deepEqual(calls,[["playwright","install-deps","--dry-run","webkit"],["playwright","install","webkit"]]);
});
test("missing packages, unsupported dry-run or exception restore full install; actual errors fail closed",()=>{
 for(const fail of [()=>({status:1,stdout:"missing"}),()=>({status:0,stdout:"unsupported platform"}),()=>0,()=>null,()=>{throw Error("unavailable")}]){
  const calls=[];
  const result=installBrowserWithVerifiedDeps({...base,mode:"verified-preflight",event:"workflow_dispatch"},args=>{calls.push(args);return calls.length===1?fail():0});
  assert.equal(result,"full-install");
  assert.deepEqual(calls[1],["playwright","install","--with-deps","webkit"]);
 }
 assert.throws(()=>installBrowserWithVerifiedDeps(base,()=>1),/installation failed/);
 assert.throws(()=>installBrowserWithVerifiedDeps({...base,mode:"verified-preflight",event:"workflow_dispatch"},args=>args[1]==="install-deps"?{status:0,stdout:"All system dependencies are installed.\n"}:1),/installation failed/);
});
test("reject nonmanual and invalid options before any shell command",()=>{
 for(const input of [{...base,mode:"verified-preflight"},{...base,engine:"webkit; echo bad"},{...base,mode:"unknown"}]){
  let called=false;assert.throws(()=>installBrowserWithVerifiedDeps(input,()=>{called=true;return 0}));assert.equal(called,false);
 }
});
