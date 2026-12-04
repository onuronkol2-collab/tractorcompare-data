"""Verify GitHub provenance before bounded extraction; never deploy."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
import tempfile

REPO = "onuronkol2-collab/tractorcompare-data"
WORKFLOW = REPO + "/.github/workflows/tractorvs-github-pilot-package.yml"
FILES = {"wrangler.jsonc", "package-lock.json", "tractorvs-github-shadow.json"}
# Keep these fixed resource ceilings in sync with pilotBudget (JS).
# The per-file and member-count checks remain fail-closed.
LIMIT = 680 * 1024 * 1024
ARCHIVE_LIMIT = 256 * 1024 * 1024
DIST_LIMIT = 640 * 1024 * 1024
BUNDLE_LIMIT = 16 * 1024 * 1024

def extract(archive, target):
    seen = set()
    total = 0
    dist_bytes = bundle_bytes = dist_files = bundle_files = 0
    with tarfile.open(archive, "r|gz") as tar:
        for item in tar:
            name = item.name
            parts = name.split("/")
            if (not name or len(name) > 1024 or len(parts) > 40
                or any(p in ("", ".", "..") for p in parts)
                or re.search(r"[\\\\:\x00-\x1f\x7f]", name)
                or name in seen or len(seen) >= 30000
                or not (parts[0] in ("dist", "bundle") or name in FILES)
                or not (item.isfile() or item.isdir()) or item.sparse):
                raise ValueError("unsafe archive member")
            if name in FILES and not item.isfile():
                raise ValueError("expected regular file")
            seen.add(name)
            dest = target.joinpath(*parts)
            if item.isdir():
                dest.mkdir(parents=True, exist_ok=True)
                continue
            if item.size < 0 or item.size > 25 * 1024 * 1024:
                raise ValueError("file exceeds budget")
            total += item.size
            if total > LIMIT:
                raise ValueError("archive exceeds budget")
            if parts[0] == "dist":
                dist_bytes += item.size
                dist_files += 1
                if dist_bytes > DIST_LIMIT or dist_files > 20000:
                    raise ValueError("static assets exceed budget")
            elif parts[0] == "bundle":
                bundle_bytes += item.size
                bundle_files += 1
                if (bundle_bytes > BUNDLE_LIMIT or bundle_files > 128
                    or item.size > 10 * 1024 * 1024):
                    raise ValueError("worker bundle exceeds budget")
            elif name == "tractorvs-github-shadow.json" and item.size > 16 * 1024 * 1024:
                raise ValueError("manifest exceeds budget")
            dest.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(item) as inp, dest.open("xb") as out:
                shutil.copyfileobj(inp, out, length=65536)
            if dest.stat().st_size != item.size:
                raise ValueError("short archive member")
    if not FILES.issubset(seen) or not all((target / p).is_dir() for p in ("dist", "bundle")):
        raise ValueError("missing artifact components")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("archive", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--sha", required=True)
    p.add_argument("--run", required=True)
    p.add_argument("--attempt", required=True)
    args = p.parse_args()
    if not re.fullmatch("[a-f0-9]{40}", args.sha) or not all(
        re.fullmatch("[1-9][0-9]*", x) for x in (args.run, args.attempt)):
        raise ValueError("invalid independently expected build identity")
    run = json.loads(subprocess.check_output(["gh", "api",
        f"repos/{REPO}/actions/runs/{args.run}/attempts/{args.attempt}"]))
    if (str(run.get("id")) != args.run or str(run.get("run_attempt")) != args.attempt
        or run.get("head_sha") != args.sha or run.get("head_branch") != "main"
        or run.get("event") != "workflow_dispatch"
        or run.get("path") != ".github/workflows/tractorvs-github-pilot-package.yml"
        or run.get("status") != "completed" or run.get("conclusion") != "success"
        or (run.get("head_repository") or {}).get("full_name") != REPO
        or (run.get("repository") or {}).get("full_name") != REPO):
        raise ValueError("not an independently verified successful pilot packaging attempt")
    if args.archive.is_symlink() or not args.archive.is_file() or args.archive.stat().st_size > ARCHIVE_LIMIT:
        raise ValueError("invalid archive")
    output = args.output.absolute()
    if output.exists() or output.is_symlink():
        raise ValueError("output must not exist")
    # Copy the archive into a private directory so the verified bytes are
    # the same bytes extracted, without following caller-supplied paths twice.
    with tempfile.TemporaryDirectory(prefix="tractorvs-verified-pilot-") as scratch:
        local = Path(scratch) / "pilot.tar.gz"
        shutil.copyfile(args.archive, local)
        if local.stat().st_size > ARCHIVE_LIMIT:
            raise ValueError("archive exceeds budget")
        subprocess.run(["gh", "attestation", "verify", str(local), "--repo", REPO,
            "--signer-workflow", WORKFLOW, "--source-ref", "refs/heads/main",
            "--source-digest", args.sha, "--signer-digest", args.sha,
            "--deny-self-hosted-runners", "--predicate-type", "https://slsa.dev/provenance/v1"],
            check=True, stdout=subprocess.DEVNULL)
        output.mkdir(mode=0o700)
        try:
            extract(local, output)
            raw = (output / "tractorvs-github-shadow.json").read_bytes()
            manifest = json.loads(raw)
            if (manifest.get("commit"), manifest.get("runId"), manifest.get("attempt")) != (
                args.sha, args.run, args.attempt):
                raise ValueError("manifest identity mismatch")
            # Independent identity and file-level checks must still be run.
            print(json.dumps({"manifestSha256": hashlib.sha256(raw).hexdigest(),
                              "productionEligible": False}))
        except BaseException:
            shutil.rmtree(output)
            raise

if __name__ == "__main__":
    main()
