"""Generate native-shell install plans from the verified inventory (Python 3.11+)."""
import argparse
import json
from pathlib import Path

PLATFORMS = ["mac-arm64", "win-x64", "win-arm64", "win-x86"]


def install_location(item):
    name = item["archive"]
    kind = item["kind"]
    stem = name.split(".tar.")[0]
    if kind == "rust":
        if name.startswith("rust-std-"):
            component = "rust-std-" + stem.split("-", 3)[3]
        elif name.startswith("rust-src-"):
            component = "rust-src"
        else:
            component = next(name for name in ("cargo", "clippy", "rust-analyzer", "rustc", "rustfmt", "rust-docs") if stem.startswith(name + "-"))
            if component in ("rust-analyzer", "rustfmt", "clippy"):
                component += "-preview"
        return "rust", 2, stem + "/" + component
    if kind == "mingit":
        return "git", 0, "*"
    if kind == "windows-web":
        return ("binaryen/bin" if name.startswith("binaryen-") else "tools"), 0, "*"
    if kind == "node":
        return "node", 1, "*"
    if kind == "cmake":
        return "cmake", 1, "*"
    if kind == "wasm-bindgen":
        return "tools", 1, "*"
    if kind in ("trunk", "nextest"):
        return "tools", 0, "*"
    if kind == "binaryen":
        return "binaryen", 1, "*"
    if kind == "dotnet":
        return "dotnet", 0, "*"
    if kind == "wix":
        return "wix", 3, "tools/net6.0/any/"
    raise ValueError("Unknown install type: " + kind)


def generate(root):
    inventory = json.loads((root / "inventory.json").read_text())
    plans = root / "scripts/plans"
    plans.mkdir(parents=True, exist_ok=True)
    for platform in PLATFORMS:
        if not any(item["archive"].startswith("rustc-") and platform in item["platforms"] for item in inventory):
            (plans / (platform + ".txt")).unlink(missing_ok=True)
            continue
        rows = []
        for item in inventory:
            if platform in item["platforms"]:
                dest, strip, member = install_location(item)
                rows.append("|".join(("+".join(item["files"]), item["sha256"], dest, str(strip), member)))
        (plans / (platform + ".txt")).write_text("\n".join(rows) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, nargs="?", default=Path("."))
    generate(parser.parse_args().root)
