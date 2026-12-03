"""On a connected preparation machine, create an offline pack from a Rust release manifest."""
import argparse
import concurrent.futures
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import tomllib

HOSTS = {
    "mac-arm64": "aarch64-apple-darwin",
    "win-x64": "x86_64-pc-windows-msvc",
    "win-arm64": "aarch64-pc-windows-msvc",
    "win-x86": "i686-pc-windows-msvc",
}


def download(url, destination):
    if not url.startswith("https://static.rust-lang.org/dist/"):
        raise ValueError("Unexpected Rust distribution URL")
    subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location",
                    "--proto", "=https", "--proto-redir", "=https", "--retry", "3",
                    "--connect-timeout", "25", "--max-time", "600", "--speed-time", "45",
                    "--speed-limit", "1024", "--retry-all-errors", "--output", str(destination), url], check=True)


def build_pack(version, output):
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Use an exact stable version, such as 1.99.1")
    output.mkdir(parents=True, exist_ok=False)
    payload = output / "payload" / "rust"
    payload.mkdir(parents=True)
    base = "https://static.rust-lang.org/dist/channel-rust-" + version + ".toml"
    with tempfile.TemporaryDirectory() as staging:
        work = Path(staging)
        manifest = output / "upstream.toml"
        catalog = Path(__file__).resolve().parent.parent / "catalog"
        index = json.loads((catalog / "index.json").read_text()) if (catalog / "index.json").exists() else []
        entry = next((row for row in index if row["version"] == version), None)
        if entry and entry["format"] == "legacy":
            raise ValueError("This release predates the archived component manifest. See " + entry["source"])
        if entry:
            manifest.write_bytes(gzip.decompress((catalog / entry["file"]).read_bytes()))
            (output / "upstream.toml.sha256").write_text(entry["sha256"] + "  upstream.toml\n")
        else:
            download(base, manifest)
            download(base + ".sha256", output / "upstream.toml.sha256")
        expected = (output / "upstream.toml.sha256").read_text().split()[0]
        if hashlib.sha256(manifest.read_bytes()).hexdigest() != expected:
            raise ValueError("Rust manifest digest mismatch")
        packages = tomllib.loads(manifest.read_text())["pkg"]
        requests = {}
        for platform, host in HOSTS.items():
            for name in ("rustc", "cargo", "rustfmt-preview", "clippy-preview", "rust-analyzer-preview"):
                requests[(name, host)] = [platform]
            requests[("rust-std", host)] = [platform] if platform == "mac-arm64" else list(HOSTS)[1:]
        requests[("rust-src", "*")] = list(HOSTS)
        requests[("rust-std", "x86_64-apple-darwin")] = ["mac-arm64"]
        requests[("rust-std", "wasm32-unknown-unknown")] = list(HOSTS)
        # One offline manual covers the language, Cargo, and the standard library on every host.
        requests[("rust-docs", "aarch64-apple-darwin")] = []

        def acquire(request):
            (name, target), platforms = request
            item = packages.get(name, {}).get("target", {}).get(target, {})
            if not item.get("available"):
                return {"unavailable": True, "component": name, "target": target}
            url = item.get("xz_url", item["url"])
            digest = item.get("xz_hash", item["hash"])
            filename = url.rsplit("/", 1)[1]
            archive = work / filename
            download(url, archive)
            with archive.open("rb") as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
                    raise ValueError("Rust component digest mismatch: " + filename)
            size = archive.stat().st_size
            files = []
            with archive.open("rb") as stream:
                partsize = 48 * 1024**2 if size > 95 * 1024**2 else size
                while chunk := stream.read(partsize):
                    part = filename if partsize == size else f"{filename}.part{len(files)+1:03}"
                    (payload / part).write_bytes(chunk)
                    files.append("payload/rust/" + part)
            return dict(kind="rust", platforms=platforms, archive=filename, url=url,
                        upstreamDigest="sha256:" + digest, sha256=digest, bytes=size, files=files)

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            rows = list(executor.map(acquire, requests.items()))
    (output / "inventory.json").write_text(json.dumps([r for r in rows if "files" in r], indent=2) + "\n")
    (output / "unavailable.json").write_text(json.dumps([r for r in rows if r.get("unavailable")], indent=2) + "\n")
    print("Wrote", output, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    parser.add_argument("output", type=Path, help="new empty destination, usually versions/<version>")
    args = parser.parse_args()
    build_pack(args.version, args.output)
