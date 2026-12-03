"""Refresh the OSV snapshot for the kit's public crates. Requires Python 3.11+ and curl."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import quote

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--output", type=Path, default=root / "security/crate-advisories.json")
args = parser.parse_args()
service = "https://api.osv.dev/v1"


def request(url, payload=None):
    cmd = ["curl", "-fsSL", "--proto", "=https", "--proto-redir", "=https", "--retry", "3",
           "--max-time", "90"]
    if payload is not None:
        cmd += ["-H", "Content-Type: application/json", "--data-binary", "@-"]
    result = subprocess.run(cmd + [url], input=json.dumps(payload).encode() if payload is not None else None,
                            stdout=subprocess.PIPE, check=True)
    return json.loads(result.stdout)


def query(packages):
    queries = [{"package": {"ecosystem": "crates.io", "name": name}, "version": version}
               for name, version in packages]
    results = request(service + "/querybatch", {"queries": queries})["results"]
    if len(results) != len(queries):
        raise ValueError("Incomplete OSV batch response")
    return [(pkg, [entry["id"] for entry in row.get("vulns", [])])
            for pkg, row in zip(packages, results)]


def advisory(advisory_id):
    return advisory_id, request(service + "/vulns/" + quote(advisory_id, safe=""))


def classify(record):
    value = record.get("database_specific", {}).get("informational")
    for entry in record.get("affected", []):
        value = value or entry.get("ecosystem_specific", {}).get("informational")
        value = value or entry.get("database_specific", {}).get("informational")
    return value or "vulnerability"


packages = {(p["name"], p["version"]) for p in json.loads((root / "registry/inventory.json").read_text())}
packages.update((p["package"], p["version"]) for p in json.loads((root / "review/inventory.json").read_text()))
items = sorted(packages)
batches = [items[pos:pos + 150] for pos in range(0, len(items), 150)]
with ThreadPoolExecutor(max_workers=4) as pool:
    rows = [entry for batch in pool.map(query, batches) for entry in batch]
    records = dict(pool.map(advisory, sorted({i for _, ids in rows for i in ids})))

matches = []
for (name, version), ids in rows:
    seen = set()
    selected = []
    for advisory_id in sorted(ids, key=lambda i: (not i.startswith("RUSTSEC-"), i)):
        record = records[advisory_id]
        aliases = {advisory_id, *record.get("aliases", [])}
        if record.get("withdrawn") or aliases & seen:
            continue
        seen.update(aliases)
        selected.append({"id": advisory_id, "kind": classify(record), "summary": record.get("summary", ""),
                         "url": "https://osv.dev/vulnerability/" + advisory_id})
    if selected:
        matches.append({"name": name, "version": version, "advisories": selected})

report = {"checkedOn": datetime.now(timezone.utc).date().isoformat(), "source": service + "/querybatch",
          "ecosystem": "crates.io", "versionsChecked": len(items), "matches": matches}
args.output.parent.mkdir(parents=True, exist_ok=True)
with tempfile.NamedTemporaryFile("w", dir=args.output.parent, delete=False) as temp:
    json.dump(report, temp, indent=2)
    temp.write("\n")
Path(temp.name).replace(args.output)
print(f"Checked {len(items)} versions and recorded advisories for {len(matches)}.")
