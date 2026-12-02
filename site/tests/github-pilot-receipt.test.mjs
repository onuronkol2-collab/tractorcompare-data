import test from "node:test";
import assert from "node:assert/strict";
import {pilotTarget} from "../scripts/github-pilot-receipt.mjs";
import {productionAccount,pilotName} from "../scripts/github-isolated-pilot.mjs";
const account="b".repeat(32),versionId="12345678-abcd-1234-abcd-123456789012",subdomain="isolated-test";
const versionUrl="https://12345678-"+pilotName+"."+subdomain+".workers.dev/";
const valid={account,versionId,subdomain,versionUrl};
test("version receipt cannot point to production, mutable alias or arbitrary origin",()=>{
 assert.equal(pilotTarget(valid).origin,versionUrl.slice(0,-1));
 for(const changes of [{account:productionAccount},{versionId:"fake"},{subdomain:"evil.example"},{versionUrl:"https://tractorvs.com/"},{versionUrl:versionUrl+"?x=1"},{versionUrl:versionUrl.replace("12345678","staging")},{versionUrl:versionUrl.replace("https:","http:")},{versionUrl:versionUrl.replace("https://","https://user@")}])assert.throws(()=>pilotTarget({...valid,...changes}));
});
