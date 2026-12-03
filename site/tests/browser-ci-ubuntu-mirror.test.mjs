import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {prioritizeCanonicalMirrors,validateMirrorContext,withCanonicalMirrors,MIRROR_POLICY,hostedMirrorPrimary,validateSignedUbuntuSources,verifyMirrorInstallReceipt} from "../scripts/browser-ci-ubuntu-mirror.mjs";
const original="http://azure.archive.ubuntu.com/ubuntu/\tpriority:1\nhttps://archive.ubuntu.com/ubuntu/\tpriority:2\nhttps://security.ubuntu.com/ubuntu/\tpriority:3\n";
const expected="https://archive.ubuntu.com/ubuntu/\tpriority:1\nhttps://security.ubuntu.com/ubuntu/\tpriority:2\nhttp://azure.archive.ubuntu.com/ubuntu/\tpriority:3\n";
const base={event:"workflow_dispatch",mode:"ubuntu-mirror",workers:"2",actions:"true",platform:"linux",arch:"x64",uid:1001,engine:"webkit",osRelease:'ID=ubuntu\nVERSION_ID="24.04"\n',sources:"Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: noble noble-security\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n"};
test("only existing approved mirror endpoints are reordered; no fallback is dropped",()=>{
 assert.equal(prioritizeCanonicalMirrors(original),expected);
 for(const x of ["",original+"https://evil.example/ubuntu/ priority:4\n",original.replace("priority:2","priority:1"),original.replace("https://archive.ubuntu.com/ubuntu/","http://evil.example/"),original.replace("https://security.ubuntu.com/ubuntu/","http://azure.archive.ubuntu.com/ubuntu/"),original.replace("priority:1","priority:1 arch:amd64")])assert.throws(()=>prioritizeCanonicalMirrors(x));
});
test("manual Linux Noble context and unchanged signed Ubuntu source are mandatory",()=>{
 assert.doesNotThrow(()=>validateMirrorContext(base));
 for(const patch of [{event:"pull_request"},{event:"schedule"},{workers:"4"},{uid:0},{arch:"arm64"},{engine:"webkit; echo bad"},{osRelease:"ID=ubuntu\nVERSION_ID=26.04"},{sources:"URIs: mirror+file:/etc/apt/apt-mirrors.txt"},{sources:base.sources+"Trusted: yes\n"}])assert.throws(()=>validateMirrorContext({...base,...patch}));
});
test("actual complete installer invoked once and original restored even on failure",()=>{
 const changes=[];let calls=0;
 assert.equal(withCanonicalMirrors({original,replace:s=>changes.push(s),install:()=>{calls++;return 0}}),MIRROR_POLICY);
 assert.deepEqual(changes,[expected,original]);assert.equal(calls,1);
 for(const install of [()=>1,()=>{throw Error("package signature rejected")}]){const log=[];assert.throws(()=>withCanonicalMirrors({original,replace:s=>log.push(s),install}));assert.deepEqual(log,[expected,original]);}
 const log=[];assert.throws(()=>withCanonicalMirrors({original,replace:s=>{log.push(s);if(s===expected)throw Error("write verification failed")},install:()=>{throw Error("must not install")}}));assert.deepEqual(log,[expected,original]);
});

test("exact upstream AWS alternative is supported without dropping the original fallback",()=>{
 const aws="http://us-east-2.ec2.archive.ubuntu.com/ubuntu/";
 const input=original.replace("http://azure.archive.ubuntu.com/ubuntu/",aws);
 assert.equal(hostedMirrorPrimary(input),aws);
 assert.equal(prioritizeCanonicalMirrors(input),expected.replace("http://azure.archive.ubuntu.com/ubuntu/",aws));
 assert.throws(()=>hostedMirrorPrimary(original.split("\n").slice(1).join("\n")));
 assert.throws(()=>hostedMirrorPrimary(input.replace("us-east-2","us-west-1")));
});
test("signed mirror validation checks every source stanza and no weakened trust policy",()=>{
 const sources="Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: noble noble-updates noble-backports\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n\nTypes: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: noble-security\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n";
 assert.doesNotThrow(()=>validateSignedUbuntuSources(sources));
 for(const x of [sources.replace(/Signed-By: .*\n$/,""),sources+"Trusted: yes\n",sources+"Check-Valid-Until: no\n",sources.replace("noble-security","jammy-security"),sources.replace("URIs: mirror+file:/etc/apt/apt-mirrors.txt","URIs: https://evil.example/ubuntu/"),sources.replace("Types: deb","Types: deb\nTypes: deb")])assert.throws(()=>validateSignedUbuntuSources(x));
});
test("actual installer receipt binds the successful full install and restoration to exact run/head/engine",()=>{
 const hash=s=>createHash("sha256").update(s).digest("hex"),context={runId:7,attempt:1,headSha:"a".repeat(40),engine:"webkit",mirrorText:original,sources:base.sources};
 const receipt={schema:1,policy:MIRROR_POLICY,runId:7,attempt:1,headSha:context.headSha,engine:"webkit",primary:hostedMirrorPrimary(original),elapsedMs:120000,restored:true,originalMirrorSha256:hash(original),restoredMirrorSha256:hash(original),originalSourceSha256:hash(base.sources),restoredSourceSha256:hash(base.sources)};
 assert.equal(verifyMirrorInstallReceipt(receipt,context).mirrorPolicy,MIRROR_POLICY);
 for(const patch of [{runId:8},{attempt:2},{headSha:"b".repeat(40)},{engine:"firefox"},{restored:false},{primary:"unknown"},{restoredMirrorSha256:"b".repeat(64)},{restoredSourceSha256:"b".repeat(64)},{elapsedMs:0}])assert.throws(()=>verifyMirrorInstallReceipt({...receipt,...patch},context));
 assert.throws(()=>verifyMirrorInstallReceipt(receipt,{...context,mirrorText:expected}));
 assert.throws(()=>verifyMirrorInstallReceipt(receipt,{...context,sources:base.sources+"# changed\n"}));
});
