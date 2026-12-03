import test from "node:test";
import assert from "node:assert/strict";
import {prioritizeCanonicalMirrors,validateMirrorContext,withCanonicalMirrors,MIRROR_POLICY} from "../scripts/browser-ci-ubuntu-mirror.mjs";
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
