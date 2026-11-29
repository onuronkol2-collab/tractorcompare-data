#!/usr/bin/env python3
import importlib.util,json,os,sys,unittest,io,hashlib
from pathlib import Path
from PIL import Image
P=Path(__file__).resolve().parents[1]/"scripts/photo-trusted-original-recovery.py"
spec=importlib.util.spec_from_file_location("recovery",P);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Archive:
    remaining=10000000
    def __init__(self):self.data={}
    def get(self,key):return self.data[key]
class Client:
    def __init__(self):self.archive=Archive()
    def writer(self):return {k:len(v) for k,v in self.archive.data.items()}
    def ensure(self,k,v,inv):
        if k in self.archive.data and self.archive.data[k]!=v:raise ValueError("conflict")
        self.archive.data[k]=v;inv[k]=len(v)
class Recovery(unittest.TestCase):
    def setUp(self):
        b=io.BytesIO();Image.new("RGB",(64,64)).save(b,"JPEG");self.raw=b.getvalue()
        self.row=json.loads(m.MANIFEST.read_text())[0]
        self.row.update(expected_bytes=len(self.raw),expected_width=64,expected_height=64,expected_sha1=hashlib.sha1(self.raw).hexdigest(),expected_sha256=hashlib.sha256(self.raw).hexdigest())
        self.row["rights_evidence_ref"]=self.row["original_evidence_ref"]="github-actions-artifact:15037422585:report.json:"+self.row["expected_sha256"]
        self.cov={"missing":1,"missing_models":[{"brand":self.row["brand"],"model":self.row["model"],"missingTractorIds":[self.row["tractor_id"]]}]}
        self.client=Client();self.calls=[];self.denials=[]
    def budget(self,action,*args):
        self.calls.append(action);return {"allowed":True}
    def run_fixture(self,fetch):
        return m.run(self.client,[self.row],self.cov,fetch=fetch,budget=self.budget,public_denial=self.denials.append)
    def test_manifest_valid(self):self.assertEqual(len(m.validate_rows(json.loads(m.MANIFEST.read_text()))),4)
    def test_readback_and_no_repeated_download(self):
        r=self.run_fixture(lambda row:self.raw);self.assertEqual(r["new_verified_originals"],1);self.assertEqual(r["new_verified_bytes"],len(self.raw));self.assertEqual(len(self.denials),1)
        r=self.run_fixture(lambda row:self.fail("duplicate download"));self.assertEqual(r["existing_verified_originals"],1);self.assertEqual(self.calls,["reserve"])
    def test_digest_failure_is_durable_hold(self):
        r=self.run_fixture(lambda row:b"bad");self.assertEqual(r["held"],1)
        r=self.run_fixture(lambda row:self.fail("blind retry"));self.assertEqual(r["held"],1)
    def test_cooldown_no_network(self):
        r=m.run(self.client,[self.row],self.cov,fetch=lambda row:self.fail("cooldown bypass"),budget=lambda action:{"allowed":False});self.assertEqual(r["attempts"],0);self.assertEqual(r["deferred"],1);self.assertFalse(self.client.archive.data)
    def test_transient_once(self):
        def fail(row):raise TimeoutError()
        self.assertEqual(self.run_fixture(fail)["deferred"],1);self.assertEqual(self.run_fixture(lambda row:self.raw)["new_verified_originals"],1);self.assertEqual(self.calls,["reserve","pause","reserve"])
    def test_covered_target_not_downloaded(self):
        r=m.run(self.client,[self.row],{"missing":0,"missing_models":[]},fetch=lambda row:self.fail("covered"),budget=self.budget);self.assertEqual(r["not_missing"],1);self.assertFalse(self.calls)
if __name__=="__main__":unittest.main()
