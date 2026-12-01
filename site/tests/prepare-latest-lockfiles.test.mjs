import test from "node:test";
import assert from "node:assert/strict";
import {solverArgs,diffLockVersions,isolatedNpmEnvironment} from "../scripts/prepare-latest-lockfiles.mjs";
test("latest preparation runs the dependency solver without forcing incompatible ranges or executing install scripts",()=>{
 const args=solverArgs();
 assert.equal(args[0],"update");assert.ok(args.includes("--package-lock-only"));
 assert.ok(args.includes("--ignore-scripts"));assert.ok(args.includes("--strict-ssl=true"));
 assert.ok(args.includes("--registry=https://registry.npmjs.org/"));
 for(const forbidden of ["--force","--legacy-peer-deps","--save","--dangerously-allow-all-scripts"])assert.ok(!args.includes(forbidden));
});
test("resolution diff records additions, removals, versions and integrity changes",()=>{
 const old={packages:{"":{},"node_modules/a":{version:"1.0.0",integrity:"old"},"node_modules/b":{version:"1.0.0",integrity:"same"},"node_modules/c":{version:"1.0.0"}}};
 const next={packages:{"":{},"node_modules/a":{version:"1.0.1",integrity:"new"},"node_modules/b":{version:"1.0.0",integrity:"changed"},"node_modules/d":{version:"1.0.0"}}};
 const diff=diffLockVersions(old,next);
 assert.equal(diff.length,4);assert.deepEqual(diff.find(x=>x.path==="node_modules/a"),{path:"node_modules/a",from:"1.0.0",to:"1.0.1",integrityChanged:true});
 assert.equal(diff.find(x=>x.path==="node_modules/c").to,null);assert.equal(diff.find(x=>x.path==="node_modules/d").from,null);
 assert.equal(diff.find(x=>x.path==="node_modules/b").integrityChanged,true);
});

import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
test("npm user and global config paths are distinct, empty and isolated from inherited credentials",()=>{
 const scratch=mkdtempSync(join(tmpdir(),"tractorvs-config-test-"));
 try{
  const env=isolatedNpmEnvironment(scratch,scratch,"/usr/bin");
  assert.notEqual(env.npm_config_userconfig,env.npm_config_globalconfig);
  assert.equal(readFileSync(env.npm_config_userconfig,"utf8"),"");
  assert.equal(readFileSync(env.npm_config_globalconfig,"utf8"),"");
  assert.equal(env.npm_config_registry,"https://registry.npmjs.org/");
  assert.equal(env.npm_config_ignore_scripts,"true");
  assert.equal(env.NPM_TOKEN,undefined);assert.equal(env.NODE_AUTH_TOKEN,undefined);
 }finally{rmSync(scratch,{recursive:true,force:true})}
});
