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
    def test_reviewed_mpo_profile_is_digest_and_identity_bound(self):
        c=json.loads(m.CONFIG.read_text())
        row=next(r for r in c["items"] if r["sha256"]==m.MPO_SHA)
        self.assertEqual(m.historical_image_profile(row),("MPO",((7008,3944),(1920,1080))))
        changed=dict(row,registry=dict(row["registry"],fileId="wrong-model"))
        with self.assertRaises(ValueError):m.historical_image_profile(changed)
        self.assertEqual(m.historical_image_profile(dict(row,sha256="a"*64)),("JPEG",((7008,3944),)))
    def test_mpo_requires_both_exact_decodable_frames(self):
        from unittest.mock import MagicMock
        row=next(r for r in json.loads(m.CONFIG.read_text())["items"] if r["sha256"]==m.MPO_SHA)
        def image(second=(1920,1080),count=2):
            im=MagicMock();im.__enter__.return_value=im
            im.format="MPO";im.n_frames=count;im.size=(7008,3944)
            def seek(i):im.size=((7008,3944),second)[i]
            im.seek.side_effect=seek
            return im
        first,decoded=image(),image()
        with patch.object(m.Image,"open",side_effect=[first,decoded]):
            m.verify_historical_image(b"fixture",row)
        self.assertEqual(decoded.load.call_count,2)
        with patch.object(m.Image,"open",side_effect=[image(),image(second=(1921,1080))]):
            with self.assertRaises(ValueError):m.verify_historical_image(b"fixture",row)
        with patch.object(m.Image,"open",return_value=image(count=3)):
            with self.assertRaises(ValueError):m.verify_historical_image(b"fixture",row)
        with patch.object(m.Image,"open",return_value=image()):
            with self.assertRaises(ValueError):m.verify_historical_image(b"fixture",dict(row,sha256="a"*64))
if __name__=="__main__":unittest.main()
