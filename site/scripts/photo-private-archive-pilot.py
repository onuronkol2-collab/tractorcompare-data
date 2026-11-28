#!/usr/bin/env python3
"""One owner-dispatched private Storage acceptance pilot; no acquisition or publication."""
import hashlib, importlib.util, io, json, os, tempfile, time, zipfile
from pathlib import Path
from urllib.request import Request
from urllib.error import HTTPError
from PIL import Image
SPEC=importlib.util.spec_from_file_location("archive",Path(__file__).with_name("photo-private-archive.py"))
archive=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(archive)
UID="36592346-cb20-4a25-a0d0-6618a877f4fe"
SHA="39e75e351c608eaaac23a37dd74045c2485307f7a8a866684502db25f13734b6"
SHA1="f8a4e8a5f400263c1714219667401d686f31265b"
SIZE=9546739
SOURCE="https://upload.wikimedia.org/wikipedia/commons/e/e4/Hattat_B_3105%2C_Agritechnica_2023%2C_Hanover_%28P1160245%29.jpg"
TARGET="5b745a3d-b5f6-4635-b90a-b77c61709cfe"
def checked_original(path):
    if not path.is_file() or path.stat().st_size>64*1024*1024:raise ValueError("artifact unavailable or oversized")
    with zipfile.ZipFile(path) as z:
        matches=[i for i in z.infolist() if i.filename=="candidate-1.jpg"]
        if len(matches)!=1 or matches[0].file_size!=SIZE:raise ValueError("unexpected original entry")
        with z.open(matches[0]) as f:raw=f.read(SIZE+1)
    if len(raw)!=SIZE or archive.digest(raw)!=SHA or hashlib.sha1(raw,usedforsecurity=False).hexdigest()!=SHA1:raise ValueError("original digest mismatch")
    with Image.open(io.BytesIO(raw)) as im:
        if im.format!="JPEG" or im.size!=(4608,3456) or getattr(im,"n_frames",1)!=1:raise ValueError("unexpected original dimensions")
        im.verify()
    with Image.open(io.BytesIO(raw)) as im:im.load()
    return raw
def login(opener,key,email,password):
    if not key.startswith("sb_publishable_") or not email or not password:raise ValueError("missing scoped login configuration")
    url=archive.ORIGIN+"/auth/v1/token?grant_type=password"
    body=json.dumps({"email":email,"password":password}).encode()
    with opener.open(Request(url,data=body,method="POST",headers={"apikey":key,"Content-Type":"application/json","Accept-Encoding":"identity"}),timeout=20) as res:
        if res.status!=200 or res.geturl()!=url:raise ValueError("unexpected authentication response")
        raw=res.read(65537)
    if len(raw)>65536:raise ValueError("oversized authentication response")
    token=json.loads(raw)["access_token"]
    archive.checked_token(token,UID,time.time())
    return token
def public_access_denied(opener,key,name):
    url=archive.ORIGIN+"/storage/v1/object/public/"+archive.BUCKET+"/"+name
    try:
        with opener.open(Request(url,headers={"apikey":key},method="GET"),timeout=20):
            raise ValueError("private archive returned a public response")
    except HTTPError as e:
        if e.code not in (400,401,403,404):raise ValueError("public access test inconclusive") from None
        return e.code
def run():
    if os.environ.get("GITHUB_REPOSITORY")!="onuronkol2-collab/tractorcompare-data" or os.environ.get("GITHUB_REF")!="refs/heads/main" or os.environ.get("GITHUB_EVENT_NAME")!="workflow_dispatch" or os.environ.get("GITHUB_ACTOR")!="onuronkol2-collab" or os.environ.get("ARCHIVE_FREE_CAPACITY_CONFIRMED")!="true":raise ValueError("trusted owner main run and confirmed free capacity required")
    raw=checked_original(Path(os.environ["RUNNER_TEMP"])/"tractorvs-archive-pilot.zip")
    key=os.environ["TRACTORVS_ARCHIVE_PUBLISHABLE_KEY"]
    opener=archive.build_opener(archive.ProxyHandler({}),archive.acq.NoRedirect())
    token=login(opener,key,os.environ["TRACTORVS_ARCHIVE_EMAIL"],os.environ["TRACTORVS_ARCHIVE_PASSWORD"])
    client=archive.Archive(key,token,UID,{"free_plan_verified":True,"observed_at":int(time.time()),"available_bytes":32*1024*1024},opener=opener)
    # This is an isolated pilot checkpoint, NOT an authoritative acquisition head.
    # No provider call and no change to any existing review or rejection ledger.
    name=SHA+".jpg"
    identity=archive.digest(json.dumps(["commons",SOURCE,SHA1,SHA,TARGET],ensure_ascii=False).encode())
    state={"version":1,"paused_until":{},"held":{},"completed":{identity:{"local_path":name}}}
    with tempfile.TemporaryDirectory(prefix="private-photo-archive-") as tmp:
        root=Path(tmp)/"source";root.mkdir(mode=0o700)
        dst=Path(tmp)/"restored";dst.mkdir(mode=0o700)
        with open(root/name,"xb",opener=lambda p,f:os.open(p,f,0o600)) as f:f.write(raw)
        checkpoint=archive.persist(client,root,state)
        # Repeat same-key no-upsert; readback must remain byte-identical.
        client.put("originals/"+name,raw)
        restored=archive.restore(client,checkpoint,dst,Path(tmp)/"restored-state.json")
        if restored!=state or (dst/name).read_bytes()!=raw:raise ValueError("restore mismatch")
        denial=public_access_denied(opener,key,"originals/"+name)
    print("PRIVATE_ARCHIVE_PILOT_OK "+json.dumps({"original_bytes":SIZE,"original_sha256":SHA,"pilot_checkpoint":checkpoint,"identical_restore":True,"duplicate_readback":True,"public_get_denied_http":denial,"acquisition_head":False,"publication_authorized":False}))
if __name__=="__main__":
    try:run()
    except Exception:
        # Never print provider error bodies, passwords, keys, tokens or request URLs.
        print("PRIVATE_ARCHIVE_PILOT_FAILED: check protected environment, artifact, storage authorization and capacity")
        raise SystemExit(1)
