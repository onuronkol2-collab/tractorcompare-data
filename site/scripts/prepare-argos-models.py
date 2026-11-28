"""Stage one reviewed-index direct model without installing or executing it."""
import argparse, hashlib, json, stat, tempfile, time, zipfile
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import build_opener, HTTPRedirectHandler
MAX_BYTES=250*1024*1024
MAX_EXPANDED=1024*1024*1024
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        raise ValueError("Unexpected model redirect")
def inspect(path, model):
    with zipfile.ZipFile(path) as z:
        entries=z.infolist()
        if len(entries)>10000 or sum(i.file_size for i in entries)>MAX_EXPANDED:
            raise ValueError("Archive limits")
        seen=set()
        for i in entries:
            n=i.filename
            if n.startswith(("/", "\\")) or "\\" in n or ":" in n or ".." in n.split("/") or n in seen or stat.S_ISLNK(i.external_attr>>16):
                raise ValueError("Unsafe archive entry")
            seen.add(n)
        metadata=[i for i in entries if i.filename.split("/")[-1]=="metadata.json"]
        if len(metadata)!=1 or metadata[0].file_size>65536:
            raise ValueError("Metadata missing or ambiguous")
        m=json.loads(z.read(metadata[0]))
        if (m.get("from_code"),m.get("to_code"),m.get("package_version"))!=("en",model["code"],model["version"]):
            raise ValueError("Incorrect model identity")
        return [i.filename for i in entries if "licen" in i.filename.lower() or "copying" in i.filename.lower()][:30]
def stage(model, directory, alternate=False):
    u=urlparse(model["url"])
    expected="/v1/translate-en_"+model["code"]+"-"+model["version"].replace(".","_")+".argosmodel"
    if (u.scheme,u.netloc,u.path,u.query,u.fragment)!=("https","argos-net.com",expected,"",""):
        raise ValueError("Unexpected upstream URL")
    url=model["url"]
    if alternate:
        import re
        cid=model.get("upstreamIpfsCid","")
        if not re.fullmatch(r"Qm[1-9A-HJ-NP-Za-km-z]{44}",cid):
            raise ValueError("No upstream alternate CID")
        url="https://ipfs.io/ipfs/"+cid
    elif model.get("primaryHold"):
        raise ValueError("Upstream HTTP 403 hold; do not retry automatically")
    path=directory/Path(expected).name
    h=hashlib.sha256(); total=0; deadline=time.monotonic()+180
    with build_opener(NoRedirect).open(url,timeout=30) as response,path.open("xb") as out:
        if response.status!=200: raise ValueError("Unexpected HTTP status")
        while True:
            if time.monotonic()>deadline: raise TimeoutError("Model download deadline")
            chunk=response.read(1024*1024)
            if not chunk: break
            total+=len(chunk)
            if total>MAX_BYTES: raise ValueError("Download size limit")
            h.update(chunk); out.write(chunk)
    licences=inspect(path,model)
    return {"locale":model["locale"],"sha256Observed":h.hexdigest(),"bytes":total,"licenceEntries":licences,"reviewed":False,"installed":False,"transport":"upstream-listed IPFS gateway (CID verification pending)" if alternate else "primary HTTPS"}
def selftest():
    model={"code":"de","version":"1.3"}
    with tempfile.TemporaryDirectory() as td:
        p=Path(td)/"fixture.zip"
        for name,metadata,ok in [("model/LICENSE",{"from_code":"en","to_code":"de","package_version":"1.3"},True),("../LICENSE",{"from_code":"en","to_code":"de","package_version":"1.3"},False),("model/LICENSE",{"from_code":"en","to_code":"fr","package_version":"1.3"},False)]:
            with zipfile.ZipFile(p,"w") as z:
                z.writestr("model/metadata.json",json.dumps(metadata));z.writestr(name,"fixture")
            try: inspect(p,model)
            except ValueError:
                if ok: raise
            else:
                if not ok: raise AssertionError("Invalid archive accepted")
    print("3 fixture cases passed; no linguistic inference")
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--alternate",action="store_true");p.add_argument("--locale");p.add_argument("--selftest",action="store_true")
    a=p.parse_args()
    if a.selftest: selftest();return
    manifest=json.loads(Path(__file__).with_name("argos-model-manifest.json").read_text())
    models=[m for m in manifest["models"] if m["locale"]==a.locale]
    if len(models)!=1: raise ValueError("Unknown locale")
    with tempfile.TemporaryDirectory() as td:
        result=stage(models[0],Path(td),a.alternate)
        print(json.dumps(result,ensure_ascii=True))
if __name__=="__main__": main()
