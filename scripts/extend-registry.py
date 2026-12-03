"""Add checksummed crates.io archives from a local lockfile to a kit copy."""
import argparse
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import tomllib

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("lockfile", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
manifest = root / "registry/inventory.json"
inventory = json.loads(manifest.read_text())
existing = {(entry["name"], entry["version"]): entry for entry in inventory}
pending = []
for item in tomllib.loads(args.lockfile.read_text())["package"]:
    if item.get("source") != "registry+https://github.com/rust-lang/crates.io-index":
        continue
    name, version, sha = item["name"], item["version"], item["checksum"]
    if not re.fullmatch(r"[A-Za-z0-9_-]+", name) or not re.fullmatch(r"[0-9A-Za-z.+-]+", version):
        raise ValueError("Invalid package identifier")
    if not re.fullmatch(r"[a-f0-9]{64}", sha):
        raise ValueError("Invalid lockfile digest")
    old = existing.get((name, version))
    if old:
        if old["sha256"] != sha:
            raise ValueError("Conflicting lockfile digest for "+name+" "+version)
    else:
        pending.append((name, version, sha))


def acquire(entry):
    name, version, sha = entry
    filename = f"{name}-{version}.crate"
    destination = root / "registry/crates" / name[0] / filename
    destination.parent.mkdir(parents=True, exist_ok=True)
    url = f"https://static.crates.io/crates/{name}/{filename}"
    with tempfile.TemporaryDirectory(dir=destination.parent) as temp:
        staged = Path(temp) / filename
        subprocess.run(["curl", "-fsSL", "--retry", "3", "--proto", "=https",
                        "--proto-redir", "=https", url, "-o", str(staged)], check=True)
        with staged.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != sha:
                raise ValueError("Archive checksum mismatch for " + filename)
        staged.replace(destination)
    return dict(name=name, version=version, sha256=sha, bytes=destination.stat().st_size,
                file=destination.relative_to(root).as_posix(), url=url)


with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
    inventory.extend(executor.map(acquire, pending))
inventory.sort(key=lambda p: (p["name"], p["version"]))
with tempfile.NamedTemporaryFile(mode="w", dir=manifest.parent, delete=False) as f:
    json.dump(inventory, f, indent=2)
    f.write("\n")
Path(f.name).replace(manifest)
print("Added", len(pending), "verified public crate versions.")
