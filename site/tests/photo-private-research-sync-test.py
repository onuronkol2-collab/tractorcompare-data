"""Private backup integration: isolated fixtures, no real credentials or network."""
import importlib.util,json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
spec=importlib.util.spec_from_file_location("sync",Path(__file__).parents[1]/"scripts/photo-private-research-sync.py")
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ResearchPrivateSync(unittest.TestCase):
    def make_state(self,root,run="123"):
        root.mkdir()
        for n,d in [("commons-budget.json",{"version":1,"provider":"commons","requests":[1,2],"cooldownUntil":999}),("commons-collector.json",{"version":1,"cooldownUntil":999,"files":{}}),("independent-state.json",{"version":1,"jobs":[],"cooldowns":[]})]:
            (root/n).write_text(json.dumps(d))
        m.checkpoint.seal(root,run)
    def test_exact_byte_roundtrip(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/"source";self.make_state(root)
            dest=Path(tmp)/"dest";dest.mkdir()
            m.unpack(m.envelope(root,"123"),"123",dest)
            for n in m.checkpoint.NAMES|{"checkpoint.json"}:self.assertEqual((root/n).read_bytes(),(dest/n).read_bytes())
    def test_old_run_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/"source";self.make_state(root)
            dest=Path(tmp)/"dest";dest.mkdir()
            with self.assertRaises(ValueError):m.unpack(m.envelope(root,"123"),"124",dest)
            self.assertFalse(any(dest.iterdir()))
    def test_tamper_not_accepted(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/"source";self.make_state(root)
            (root/"commons-budget.json").write_text("{}")
            with self.assertRaises(ValueError):m.envelope(root,"123")
    def test_missing_index_never_falls_back(self):
        class Empty:
            def index(self,*args):return None
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):m.restore(Empty(),"123",Path(tmp))
            self.assertFalse(any(Path(tmp).iterdir()))
    def test_historic_list_exact_and_reject_changed(self):
        c=json.loads(m.CONFIG.read_text());self.assertEqual(len(c["items"]),9)
        self.assertEqual(sum(r["bytes"] for r in c["items"]),79460196)
        for r in c["items"]:self.assertTrue(m.current_registry(r))
        r=dict(c["items"][0]);r["registry"]=dict(r["registry"],license="unknown")
        self.assertFalse(m.current_registry(r))
    def test_historic_budget_defers_without_download(self):
        class Client:
            archive=type("A",(),{"remaining":0})()
            def index(self,*args):return None
        c=json.loads(m.CONFIG.read_text())
        with patch.object(m,"download_artifact",side_effect=AssertionError("unexpected download")):
            result=m.sync_historical(Client(),{},c["items"])
        self.assertEqual(result["capacity_deferred"],9)
        self.assertEqual(result["verified_historical_imports"],0)
    def test_manifest_no_publication(self):
        row=json.loads(m.CONFIG.read_text())["items"][0]
        d=json.loads(m.historical_manifest(row))
        self.assertFalse(d["publicationAuthorized"]);self.assertFalse(d["acquisition_head"])
if __name__=="__main__":unittest.main()
