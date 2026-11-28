#!/usr/bin/env python3
"""Trusted-main archive integration. No publication and no fresh image-provider calls."""
import argparse, base64, hashlib, importlib.util, io, json, os, re, subprocess, tempfile, time, zipfile
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request
from urllib.error import HTTPError
from PIL import Image
HERE=Path(__file__).resolve().parent
def load(name,file):
    spec=importlib.util.spec_from_file_location(name,HERE/file)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
store=load("private_archive","photo-private-archive.py")
pilot=load("private_pilot","photo-private-archive-pilot.py")
checkpoint=load("research_checkpoint","photo-research-checkpoint.py")
UID=pilot.UID
CONFIG=HERE.parent/"docs/photo-private-archive-integration-20261128.json"
TABLE="/rest/v1/tc_photo_archive_index"
RUN=re.compile(r"[1-9][0-9]{0,19}")
SAFE_NAME=re.compile(r"[0-9a-f]{64}[.](jpg|png|webp|json)")
MAX_LIST=2000
MAX_MANIFEST=store.MAX_JSON
MAX_HISTORIC_ZIP=64*1024*1024

class Client:
    def __init__(self,key,token,config,*,now=time.time,opener=None):
        self.key=key;self.token=token;self.now=now;self.config=config
        self.opener=opener or store.build_opener(store.ProxyHandler({}),store.acq.NoRedirect())
        store.checked_token(token,UID,now())
        if not key.startswith("sb_publishable_"):raise ValueError("publishable key required")
        self.archive=None
    def json_request(self,method,path,body=None,*,allowed=(200,)):
        store.checked_token(self.token,UID,self.now())
        headers={"apikey":self.key,"Authorization":"Bearer "+self.token,"Accept-Encoding":"identity","Accept":"application/json","Content-Type":"application/json"}
        if method=="POST" and path.startswith(TABLE):headers["Prefer"]="return=minimal"
        url=store.ORIGIN+path
        with self.opener.open(Request(url,data=None if body is None else store.encode(body),headers=headers,method=method),timeout=25) as res:
            if res.geturl()!=url or res.status not in allowed:raise ValueError("unexpected API response")
            raw=res.read(MAX_MANIFEST+1)
        if len(raw)>MAX_MANIFEST:raise ValueError("oversized API response")
        return json.loads(raw) if raw else None
    def index(self,kind,reference):
        result=self.json_request("GET",TABLE+"?"+urlencode({"kind":"eq."+kind,"reference":"eq."+reference,"select":"kind,reference,manifest_sha256,manifest_bytes","limit":"2"}))
        if not isinstance(result,list) or len(result)>1:raise ValueError("invalid archive index")
        if not result:return None
        row=result[0]
        if row.get("kind")!=kind or row.get("reference")!=reference or not store.SHA.fullmatch(row.get("manifest_sha256","")) or type(row.get("manifest_bytes")) is not int or not 1<=row["manifest_bytes"]<=MAX_MANIFEST:raise ValueError("invalid archive index row")
        return row
    def bind(self,kind,reference,raw):
        row={"kind":kind,"reference":reference,"manifest_sha256":store.digest(raw),"manifest_bytes":len(raw)}
        old=self.index(kind,reference)
        if old is not None and old!=row:raise ValueError("immutable index conflict")
        if old is None:
            try:self.json_request("POST",TABLE,row,allowed=(201,204))
            except HTTPError as e:
                if e.code!=409:raise
        if self.index(kind,reference)!=row:raise ValueError("index readback failed")
    def inventory(self):
        found={}
        for prefix in ("originals","manifests"):
            for offset in range(0,MAX_LIST,100):
                data=self.json_request("POST","/storage/v1/object/list/"+store.BUCKET,{"prefix":prefix,"limit":100,"offset":offset,"sortBy":{"column":"name","order":"asc"}})
                if not isinstance(data,list) or len(data)>100:raise ValueError("invalid archive listing")
                for row in data:
                    name=row.get("name","");size=(row.get("metadata") or {}).get("size")
                    if not SAFE_NAME.fullmatch(name) or type(size) is not int or size<=0 or size>store.acq.MAX_BYTES or prefix+"/"+name in found:raise ValueError("unexpected archive object")
                    store.key_info(prefix+"/"+name)
                    found[prefix+"/"+name]=size
                if len(data)<100:break
            else:raise ValueError("archive inventory pagination cap")
        return found
    def writer(self):
        now=int(self.now())
        if self.config.get("version")!=1 or type(self.config.get("plan_verified_at")) is not int or not 0<=now-self.config["plan_verified_at"]<=self.config.get("plan_lease_seconds",0):raise ValueError("Free plan observation expired; reverify before writing")
        inventory=self.inventory()
        cap=self.config["archive_cap_bytes"]
        if type(cap) is not int or not 0<cap<=128*1024*1024:raise ValueError("invalid archive cap")
        remaining=cap-sum(inventory.values())
        if remaining<0:raise ValueError("archive capacity cap reached")
        self.archive=store.Archive(self.key,self.token,UID,{"free_plan_verified":True,"observed_at":now,"available_bytes":remaining},now=self.now,opener=self.opener)
        return inventory
    def reader(self):
        # GET does not spend storage-write capacity. No writes through this client.
        return store.Archive(self.key,self.token,UID,{"free_plan_verified":True,"observed_at":int(self.now()),"available_bytes":0},now=self.now,opener=self.opener)
    def ensure(self,key,raw,inventory):
        if store.digest(raw)!=store.key_info(key)[0]:raise ValueError("content digest mismatch")
        if key in inventory:
            if inventory[key]!=len(raw) or self.archive.get(key)!=raw:raise ValueError("existing object mismatch")
        else:
            self.archive.put(key,raw)
            inventory[key]=len(raw)
    def store_indexed(self,kind,reference,raw,inventory):
        old=self.index(kind,reference)
        if old is not None:
            if old["manifest_sha256"]!=store.digest(raw) or old["manifest_bytes"]!=len(raw):raise ValueError("indexed manifest mismatch")
        self.ensure("manifests/"+store.digest(raw)+".json",raw,inventory)
        self.bind(kind,reference,raw)

def validate_run(run):
    if not isinstance(run,str) or not RUN.fullmatch(run):raise ValueError("exact trusted research run ID required")

def envelope(root,run):
    validate_run(run);checkpoint.verify(root,run)
    members={}
    for name in sorted(checkpoint.NAMES|{"checkpoint.json"}):
        raw=(root/name).read_bytes()
        if len(raw)>checkpoint.CAP:raise ValueError("checkpoint member cap")
        members[name]=base64.b64encode(raw).decode("ascii")
    data=store.encode({"version":1,"kind":"research_checkpoint","run_id":run,"members":members,"publicationAuthorized":False})
    if len(data)>MAX_MANIFEST:raise ValueError("private research envelope too large")
    return data

def unpack(raw,run,target):
    validate_run(run);data=json.loads(raw)
    if set(data)!={"version","kind","run_id","members","publicationAuthorized"} or type(data["version"]) is not int or data["version"]!=1 or data["kind"]!="research_checkpoint" or data["run_id"]!=run or data["publicationAuthorized"] is not False or set(data["members"])!=checkpoint.NAMES|{"checkpoint.json"}:raise ValueError("wrong checkpoint binding")
    if target.is_symlink() or not target.is_dir() or any(target.iterdir()):raise ValueError("empty restore destination required")
    for name,encoded in data["members"].items():
        content=base64.b64decode(encoded,validate=True)
        if not 0<len(content)<=checkpoint.CAP:raise ValueError("checkpoint member cap")
        with open(target/name,"xb",opener=lambda p,f:os.open(p,f,0o600)) as f:f.write(content)
    checkpoint.verify(target,run)

def restore(client,run,dest):
    validate_run(run)
    row=client.index("research_checkpoint",run)
    if row is None:raise ValueError("exact preceding run not privately archived")
    raw=client.reader().get("manifests/"+row["manifest_sha256"]+".json")
    if len(raw)!=row["manifest_bytes"]:raise ValueError("index byte length mismatch")
    # Stage/verify all bytes before moving into existing empty restore directory.
    with tempfile.TemporaryDirectory(prefix=".photo-restore-",dir=dest.parent) as tmp:
        stage=Path(tmp)
        unpack(raw,run,stage)
        if dest.is_symlink() or not dest.is_dir() or any(dest.iterdir()):raise ValueError("empty checkpoint destination required")
        for name in sorted(checkpoint.NAMES|{"checkpoint.json"}):os.replace(stage/name,dest/name)
    checkpoint.verify(dest,run)

def current_registry(row):
    # Do not accept changed registry identity, license, attribution or source.
    registry=row["registry"]
    path=HERE.parent/"src/lib/historical-licensed-photos.ts"
    matches=[]
    for line in path.read_text(encoding="utf-8").splitlines():
        if '"fileId":"'+registry["fileId"]+'"' in line:
            try:matches.append(json.loads(line.strip().rstrip(",")))
            except json.JSONDecodeError:raise ValueError("registry record not parseable") from None
    return len(matches)==1 and all(matches[0].get(k)==v for k,v in registry.items())

def historical_bytes(zpath,row):
    if not zpath.is_file() or zpath.stat().st_size>MAX_HISTORIC_ZIP:raise ValueError("historical artifact exceeds cap")
    with zipfile.ZipFile(zpath) as z:
        items=[i for i in z.infolist() if i.filename==row["entry"]]
        if len(items)!=1 or items[0].file_size!=row["bytes"]:raise ValueError("historic artifact entry mismatch")
        with z.open(items[0]) as f:raw=f.read(row["bytes"]+1)
    if len(raw)!=row["bytes"] or store.digest(raw)!=row["sha256"] or hashlib.sha1(raw,usedforsecurity=False).hexdigest()!=row["sha1"]:raise ValueError("historical original integrity mismatch")
    verify_historical_image(raw,row)
    return raw

# Exact previously reviewed MPO original; not a general multi-frame admission rule.
# Evidence: site/docs/photo-evidence-hattat-tafe-three-20261125.json.
MPO_SHA="63dd78d2b4f045cb4befe370073bd53f74351805fa7a4160052e6ceb46dd2118"
def historical_image_profile(row):
    size=(row["registry"]["width"],row["registry"]["height"])
    if row["sha256"]==MPO_SHA:
        if row["registry"]["fileId"]!="tafe-7515-cab-advanced-representative-marcelx42-2023" or size!=(7008,3944) or row["bytes"]!=8617508 or row["sha1"]!="66fef0f9eb34f01ffa4032d647ee17b9d2693fd4":
            raise ValueError("reviewed MPO binding mismatch")
        return "MPO",((7008,3944),(1920,1080))
    return "JPEG",(size,)

def verify_historical_image(raw,row):
    fmt,sizes=historical_image_profile(row)
    with Image.open(io.BytesIO(raw)) as im:
        if im.format!=fmt or im.size!=sizes[0] or getattr(im,"n_frames",1)!=len(sizes):
            raise ValueError("historical image format mismatch")
        if fmt=="JPEG":im.verify()
    with Image.open(io.BytesIO(raw)) as im:
        if im.format!=fmt or getattr(im,"n_frames",1)!=len(sizes):raise ValueError("historical image frame count mismatch")
        for index,size in enumerate(sizes):
            im.seek(index)
            if im.size!=size:raise ValueError("historical image frame dimensions mismatch")
            im.load()
            if im.size!=size:raise ValueError("historical decoded frame dimensions mismatch")


def historical_manifest(row):
    return store.encode({"version":1,"kind":"historic_original","sha256":row["sha256"],"sha1":row["sha1"],"bytes":row["bytes"],"artifact":row["artifact"],"entry":row["entry"],"registry":row["registry"],"publicationAuthorized":False,"acquisition_head":False})

def download_artifact(artifact,path):
    if type(artifact) is not int or artifact<=0:raise ValueError("invalid artifact")
    # Only the read-only GitHub token; never send the Supabase credentials to gh.
    env={k:v for k,v in os.environ.items() if k in ("PATH","HOME","GH_TOKEN","GITHUB_REPOSITORY","RUNNER_TEMP")}
    with open(path,"xb") as out:
        result=subprocess.run(["gh","api","repos/onuronkol2-collab/tractorcompare-data/actions/artifacts/"+str(artifact)+"/zip"],stdout=out,stderr=subprocess.DEVNULL,env=env,timeout=90)
    if result.returncode or path.stat().st_size>MAX_HISTORIC_ZIP:raise ValueError("historical artifact unavailable")

def sync_historical(client,inventory,items):
    imported=existing=deferred=retired=0
    if not isinstance(items,list) or len(items)>50:raise ValueError("invalid historical manifest")
    with tempfile.TemporaryDirectory(prefix="photo-history-private-") as tmp:
        archives={}
        for row in items:
            if not current_registry(row):
                retired+=1;continue
            name="originals/"+row["sha256"]+".jpg";raw_manifest=historical_manifest(row)
            old=client.index("historic_original",row["sha256"])
            manifest_key="manifests/"+store.digest(raw_manifest)+".json"
            if old is not None:
                if old["manifest_sha256"]!=store.digest(raw_manifest) or old["manifest_bytes"]!=len(raw_manifest) or inventory.get(name)!=row["bytes"] or inventory.get(manifest_key)!=len(raw_manifest):raise ValueError("indexed original missing or inconsistent")
                existing+=1;continue
            needed=(0 if name in inventory else row["bytes"])+(0 if manifest_key in inventory else len(raw_manifest))
            if needed>client.archive.remaining:
                deferred+=1;continue
            if row["artifact"] not in archives:
                path=Path(tmp)/(str(row["artifact"])+".zip")
                download_artifact(row["artifact"],path);archives[row["artifact"]]=path
            try:
                raw=historical_bytes(archives[row["artifact"]],row)
            except (ValueError,OSError,zipfile.BadZipFile):
                # Only fixed registry identifier and stage; no private source, token or response body.
                print("PRIVATE_HISTORICAL_VALIDATION_FAILED "+row["registry"]["fileId"])
                raise
            client.ensure(name,raw,inventory)
            client.store_indexed("historic_original",row["sha256"],raw_manifest,inventory)
            imported+=1
    return {"verified_historical_imports":imported,"already_indexed":existing,"capacity_deferred":deferred,"retired_or_changed":retired}

def main():
    p=argparse.ArgumentParser();p.add_argument("mode",choices=["sync","restore"]);p.add_argument("run");p.add_argument("root",type=Path);a=p.parse_args()
    if os.environ.get("GITHUB_REPOSITORY")!="onuronkol2-collab/tractorcompare-data" or os.environ.get("GITHUB_REF")!="refs/heads/main" or os.environ.get("GITHUB_EVENT_NAME") not in ("schedule","workflow_dispatch") or os.environ.get("GITHUB_RUN_ATTEMPT")!="1":raise ValueError("trusted main first attempt required")
    if a.mode=="sync" and a.run!=os.environ.get("GITHUB_RUN_ID"):raise ValueError("cannot seal another research run")
    key=os.environ["TRACTORVS_ARCHIVE_PUBLISHABLE_KEY"]
    config=json.loads(CONFIG.read_text())
    opener=store.build_opener(store.ProxyHandler({}),store.acq.NoRedirect())
    token=pilot.login(opener,key,os.environ["TRACTORVS_ARCHIVE_EMAIL"],os.environ["TRACTORVS_ARCHIVE_PASSWORD"])
    client=Client(key,token,config,opener=opener)
    if a.mode=="restore":
        restore(client,a.run,a.root);print("PRIVATE_RESEARCH_RESTORE_OK");return
    raw=envelope(a.root,a.run)
    inventory=client.writer()
    client.store_indexed("research_checkpoint",a.run,raw,inventory)
    # Roundtrip exact state; private index is not committed until readback succeeds.
    with tempfile.TemporaryDirectory(prefix="photo-checkpoint-verify-") as tmp:
        restore(client,a.run,Path(tmp))
    result=sync_historical(client,inventory,config["items"])
    print("PRIVATE_RESEARCH_SYNC_OK "+json.dumps({**result,"run_id":a.run,"checkpoint_digest":store.digest(raw),"archive_bytes":sum(inventory.values()),"publication_authorized":False}))
if __name__=="__main__":
    try:main()
    except Exception as e:
        # Type-only diagnostics; credentials and private evidence never appear in public logs.
        print("PRIVATE_RESEARCH_SYNC_FAILED "+type(e).__name__)
        raise SystemExit(1)
