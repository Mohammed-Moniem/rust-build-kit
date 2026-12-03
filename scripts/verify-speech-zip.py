"""Check every GitHub source ZIP blob against HEAD and optionally extract the speech kit."""
import hashlib
import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

if len(sys.argv) not in (2, 3):
    raise SystemExit("Usage: verify-speech-zip.py source.zip [speech-output-directory]")
archive = Path(sys.argv[1])
destination = Path(sys.argv[2]) if len(sys.argv) == 3 else None
listing = subprocess.check_output(["git", "ls-tree", "-rz", "HEAD"])
expected = {}
for record in listing.split(b"\0"):
    if record:
        meta, name = record.split(b"\t", 1)
        mode, kind, oid = meta.decode().split()
        if kind == "blob":
            expected[name.decode()] = (mode, oid)

root = None
seen = set()
with zipfile.ZipFile(archive) as bundle:
    for info in bundle.infolist():
        if info.is_dir():
            continue
        prefix, name = info.filename.split("/", 1)
        if root is None:
            root = prefix
        if prefix != root or name not in expected or name in seen:
            raise ValueError("Unexpected ZIP member " + info.filename)
        seen.add(name)
        mode, oid = expected[name]
        with bundle.open(info) as data:
            if name.endswith(".cmd"):
                content = data.read().replace(b"\r\n", b"\n")
                digest = hashlib.sha1(f"blob {len(content)}\0".encode() + content)
            else:
                digest = hashlib.sha1(f"blob {info.file_size}\0".encode())
                for block in iter(lambda: data.read(2**20), b""):
                    digest.update(block)
        if digest.hexdigest() != oid:
            raise ValueError("Git blob mismatch for " + name)
        if destination is not None and name.startswith(("speech/", "payload/node/")):
            target = destination / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with bundle.open(info) as src, target.open("xb") as out:
                shutil.copyfileobj(src, out)
            if os.name == "posix" and mode == "100755":
                if not (info.external_attr >> 16) & 0o111:
                    raise ValueError("Missing execute permission in ZIP: " + name)
                target.chmod(0o755)
if seen != set(expected):
    raise ValueError("Missing ZIP entries " + str(sorted(expected.keys() - seen)[:5]))
print(f"Verified all {len(seen)} Git blobs in the {archive.stat().st_size:,}-byte source ZIP.")
