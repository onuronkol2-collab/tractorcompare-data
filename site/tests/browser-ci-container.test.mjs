import test from "node:test";
import assert from "node:assert/strict";
import {verifiedContainerReference,validateContainerContext,containerRunArgs,validatePulledImage} from "../scripts/browser-ci-container.mjs";
const versions=Array(3).fill("1.65.1"),image="mcr.microsoft.com/playwright@sha256:1507cbfc550a63a6b7396791ca4f00df17beb56342d2447b3f106c306f525579";
const context={event:"workflow_dispatch",mode:"official-container",workers:"2",actions:"true",platform:"linux",arch:"x64",uid:1001,gid:1001};
const input={image,versions,workspace:"/work/repo",nodeDir:"/opt/node/bin",output:"/temp/evidence",uid:1001,gid:1001,project:"webkit",shard:"2/2",name:"tractorvs-browser-12345678-1234-1234-1234-123456789abc"};
test("only independently verified matching release is allowed; never downgrade a newer pin",()=>{
 assert.equal(verifiedContainerReference(versions),image);
 for(const v of [[],["1.65.1"],["1.65.2","1.65.2","1.65.2"],["1.65.1","1.65.1","1.65.2"],["__proto__","__proto__","__proto__"]])assert.throws(()=>verifiedContainerReference(v));
});
test("container is manual, two-worker, Linux non-root only",()=>{
 assert.doesNotThrow(()=>validateContainerContext(context));
 for(const patch of [{event:"pull_request"},{event:"schedule"},{mode:"baseline"},{workers:"4"},{actions:"false"},{uid:0},{gid:0},{arch:"arm64"},{platform:"win32"}])assert.throws(()=>validateContainerContext({...context,...patch}));
});
test("offline container has no privilege, no secrets, exact local source/node and dedicated output mounts",()=>{
 const a=containerRunArgs(input);
 for(const flag of ["--network=none","--read-only","--cap-drop=ALL","--security-opt=no-new-privileges","--pull=never","--workers=2","--project=webkit","--shard=2/2","--platform=linux/amd64","--output=/tractorvs-output/tests"])assert.ok(a.includes(flag),flag);
 assert.ok(a.includes("type=bind,src=/work/repo,dst=/work/repo,readonly"));
 assert.ok(a.includes("type=bind,src=/opt/node/bin,dst=/tractorvs-node,readonly"));
 assert.ok(a.includes("type=bind,src=/temp/evidence,dst=/tractorvs-output"));
 assert.ok(!a.some(v=>/GITHUB_TOKEN|GH_TOKEN|SUPABASE|docker.sock|--privileged|--network=host/.test(v)));
 for(const patch of [{image:"mcr.microsoft.com/playwright:latest"},{versions:Array(3).fill("1.65.2")},{project:"webkit; echo bad"},{shard:"1/1"},{uid:0},{workspace:"/work,ro"},{output:"/work/repo/report"},{nodeDir:"/work"},{output:"/opt/node/bin/output"},{name:"unsafe"}])assert.throws(()=>containerRunArgs({...input,...patch}));
});
test("local registry digest must match exact approved Linux amd64 image",()=>{
 const good={Os:"linux",Architecture:"amd64",RepoDigests:[image]};assert.doesNotThrow(()=>validatePulledImage(image,good));
 for(const patch of [{Os:"windows"},{Architecture:"arm64"},{RepoDigests:[]},{RepoDigests:["mcr.microsoft.com/playwright@sha256:"+"0".repeat(64)]}])assert.throws(()=>validatePulledImage(image,{...good,...patch}));
 assert.throws(()=>validatePulledImage("mcr.microsoft.com/playwright:latest",good));
});
