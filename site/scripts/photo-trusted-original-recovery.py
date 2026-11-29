#!/usr/bin/env python3
"""Trusted main: exact reviewed originals -> immutable private Storage readback.
No raw files in Actions artifacts; no publication or identity approval.
Per-source durable markers prevent blind retry after interruption.
"""
import hashlib,importlib.util,json,os,re,time,io
from pathlib import Path
from PIL import Image
HERE=Path(__file__).resolve().parent
def load(name,file):
    spec=importlib.util.spec_from_file_location(name,HERE/file)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
sync=load("archive_sync","photo-private-research-sync.py")
store=sync.store
acq=store.acq
MANIFEST=HERE.parent/"docs/photo-reviewed-original-recovery-20261129.json"
CONFIG=sync.CONFIG

def targets(coverage):
    result={}
    for row in coverage["missing_models"]:
        for uid in row["missingTractorIds"]:
            if not store.UUID.fullmatch(uid) or uid in result:raise ValueError("invalid missing target inventory")
            result[uid]=(row["brand"],row["model"])
    if len(result)!=coverage["missing"]:raise ValueError("coverage count mismatch")
    return result

def validate_rows(rows):
    if not isinstance(rows,list) or not rows:raise ValueError("empty reviewed manifest")
    seen=set()
    for row in rows:
        acq.validate(row)
        if row["provider"]!="commons" or not row.get("expected_sha256") or row.get("previous_rejection") or row.get("publication_authorized") is not False or row.get("rights_verified") is not False or row.get("visual_identity_verified") is not False or row.get("credit")!="Own work" or row.get("restrictions")!="" or row.get("license")!="CC BY-SA 4.0" or row.get("license_url")!="https://creativecommons.org/licenses/by-sa/4.0/":raise ValueError("reviewed acquisition boundary")
        if not re.fullmatch(r"github-actions-artifact:[1-9][0-9]*:report\.json:"+row["expected_sha256"],row["rights_evidence_ref"]) or row["rights_evidence_ref"]!=row["original_evidence_ref"]:raise ValueError("source evidence binding")
        key=(row["tractor_id"],row["expected_sha256"])
        if key in seen:raise ValueError("duplicate target")
        seen.add(key)
    return rows

def marker(row,kind,attempt):
    # Known deterministic content keys make interrupted attempts discoverable
    # without exposing private evidence to public artifacts or mutating index/RLS.
    raw=store.encode({"version":1,"kind":kind,"attempt":attempt,"source":row["source_page_url"],"sha256":row["expected_sha256"],"tractor_id":row["tractor_id"],"publicationAuthorized":False})
    return "manifests/"+store.digest(raw)+".json",raw

def evidence(row):
    raw=store.encode({"version":1,"kind":"source_original_readback","source":row,"original_key":"originals/"+row["expected_sha256"]+".jpg","publicationAuthorized":False})
    return "manifests/"+store.digest(raw)+".json",raw

def run(client,rows,coverage,*,fetch=acq.get_bytes,budget=acq.shared_commons_command,public_denial=lambda key:None):
    validate_rows(rows);missing=targets(coverage);inv=client.writer()
    stats={"new_verified_originals":0,"new_verified_bytes":0,"existing_verified_originals":0,"attempts":0,"held":0,"deferred":0,"not_missing":0,"publicationAuthorized":False}
    for row in rows:
        if missing.get(row["tractor_id"])!=(row["brand"],row["model"]):
            stats["not_missing"]+=1;continue
        key="originals/"+row["expected_sha256"]+".jpg";ek,er=evidence(row)
        if ek in inv:
            if key not in inv or client.archive.get(ek)!=er:raise ValueError("existing proof inconsistent")
            raw=client.archive.get(key);acq.verify(row,raw);stats["existing_verified_originals"]+=1;continue
        # Recover a fully written original after an interruption without network.
        if key in inv:
            raw=client.archive.get(key);acq.verify(row,raw)
            public_denial(key);client.ensure(ek,er,inv);stats["existing_verified_originals"]+=1;continue
        # Keep a durable attempt marker before the network request. Only an
        # explicitly recorded transient outcome permits ONE subsequent retry.
        first,first_raw=marker(row,"attempt_started",1)
        transient,_=marker(row,"transport_retryable",1)
        second,second_raw=marker(row,"attempt_started",2)
        if second in inv or (first in inv and transient not in inv):
            stats["held"]+=1;continue
        attempt=2 if first in inv else 1
        mk,mr=(second,second_raw) if attempt==2 else (first,first_raw)
        if client.archive.remaining<row["expected_bytes"]+len(er)+len(mr)+4096:
            stats["deferred"]+=1;continue
        reservation=budget("reserve")
        if reservation.get("allowed") is not True:
            stats["deferred"]+=1;break
        client.ensure(mk,mr,inv)
        stats["attempts"]+=1
        try:
            raw=fetch(row);acq.verify(row,raw)
        except acq.Deferred as err:
            budget("pause",int(err.seconds))
            # 429/503 may retry once, 401/403 are held rather than bypassed.
            if attempt==1 and str(err)=="provider cooldown":
                tk,tr=marker(row,"transport_retryable",1);client.ensure(tk,tr,inv)
            stats["deferred"]+=1;break
        except Exception as err:
            if acq.retryable_transport(err):
                budget("pause",3600)
                if attempt==1:
                    tk,tr=marker(row,"transport_retryable",1);client.ensure(tk,tr,inv)
                stats["deferred"]+=1;break
            # Digest, decoding, MIME and unclassified errors are terminal holds.
            stats["held"]+=1;continue
        client.ensure(key,raw,inv)
        if client.archive.get(key)!=raw:raise ValueError("original readback mismatch")
        public_denial(key)
        client.ensure(ek,er,inv)
        if client.archive.get(ek)!=er:raise ValueError("manifest readback mismatch")
        stats["new_verified_originals"]+=1;stats["new_verified_bytes"]+=len(raw)
    return stats

def main():
    if os.environ.get("GITHUB_REPOSITORY")!="onuronkol2-collab/tractorcompare-data" or os.environ.get("GITHUB_REF")!="refs/heads/main" or os.environ.get("GITHUB_EVENT_NAME") not in ("schedule","workflow_dispatch") or os.environ.get("GITHUB_RUN_ATTEMPT")!="1" or os.environ.get("TRACTORVS_SHARED_COMMONS_LANE")!="1":raise ValueError("trusted serialized main first attempt only")
    # Source host receives no credentials; storage uses its separate scoped client.
    key=os.environ["TRACTORVS_ARCHIVE_PUBLISHABLE_KEY"]
    opener=store.build_opener(store.ProxyHandler({}),acq.NoRedirect())
    token=sync.pilot.login(opener,key,os.environ["TRACTORVS_ARCHIVE_EMAIL"],os.environ["TRACTORVS_ARCHIVE_PASSWORD"])
    client=sync.Client(key,token,json.loads(CONFIG.read_text()),opener=opener)
    coverage=json.loads(Path("photo-discovery-report/coverage.json").read_text())
    result=run(client,json.loads(MANIFEST.read_text()),coverage,public_denial=lambda name:sync.pilot.public_access_denied(opener,key,name))
    print("PRIVATE_ORIGINAL_ACQUISITION "+json.dumps(result,sort_keys=True))
    if result["held"] or result["deferred"] or (not (result["new_verified_originals"] or result["existing_verified_originals"]) and result["not_missing"] != len(json.loads(MANIFEST.read_text()))):raise SystemExit(1)
if __name__=="__main__":
    try:main()
    except Exception as e:
        print("PRIVATE_ORIGINAL_ACQUISITION_FAILED "+type(e).__name__);raise SystemExit(1)
