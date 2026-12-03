# Dependency security review

Review date: **2026-12-03**. This review covers the bundled Cargo source inventory and the new media and pseudoterminal helpers. Keep your company's signing, package intake and deployment checks in place.

## Crate provenance and advisories

- The kit contains **1,177 distinct crates.io package versions**. The 219 newly added versions were retrieved from the official crate archive endpoint. Each SHA-256 matched both the public sparse index and its Cargo lock record. Their tar members were checked for duplicate names, absolute paths, parent traversal, links and special file types. All 219 declared a license or license file. The intake contains 29 packages with build scripts and 11 procedural macro packages. [New-archive receipts](new-crates.json) · [Complete registry](../registry/inventory.json)
- OSV was queried for all 1,177 exact crates.io versions. Withdrawn records were excluded and aliases were deduplicated. **13 historical versions** matched vulnerability or memory-safety advisories. **13 other versions** had maintenance notices only. The six recommended profile lockfiles had no active vulnerability or memory-safety matches in this snapshot. [Advisories, version numbers and upstream links](crate-advisories.json)
- `scripts/workspace.mjs check` reports archive coverage and known security holds for an app's Cargo.lock. Its `fetch`, `build` and `test` commands stop before preparing an affected version. Original compatibility archives are retained for review. A direct Cargo invocation outside this helper uses the project's own policy.
- The optional npm packages node-pty 1.1.0 and node-addon-api 7.1.1 matched their published SHA-512 integrity values and had no matching OSV records at review time. FFmpeg 9.1's source release passed PGP verification against the publisher's documented key fingerprint. The distributed CLIs were built from those source bytes. [Helper inventory](../helpers/inventory.json) · [npm receipts](../helpers/node-pty/npm.json)
- The 32-bit Windows terminal modules were built twice from those verified npm sources with the checked LLVM-MinGW compiler. All five files matched byte for byte. The Node 22.23.5 headers and import library matched the publisher's SHA-256 values. Every x86 module and executable has Control Flow Guard, ASLR and non-executable-data flags in its PE header. [Build recipe](../helpers/node-pty/build-x86.py) · [Node.js publisher checksums](https://nodejs.org/dist/v22.23.5/SHASUMS256.txt)

## Important compatibility findings

| Source pin | Recommended path |
| --- | --- |
| crypto-bigint 0.5.5 | The cryptography profile uses 0.7.11 and matching 0.14 elliptic-curve packages. An app moving between those API families needs its own tests. |
| rustls-webpki 0.102.8 or 0.103.15, webpki-root-certs or webpki-roots 1.0.9 | Use the tested 0.103.17 verifier and 1.0.12 root certificate package where the application's dependency constraints permit. |
| Public upstream audio graph using Candle 0.9.2 and ZIP 7.2.0 | The independently tested CPU inference profile uses Candle 0.11.1 and ZIP 9.9.0. The upstream compatibility graph also contains affected RSA, curve and TLS package versions. Use the recorded advisories when updating an application lockfile. |
| Other historical archives | Consult the exact versions and advisory URLs in the machine-readable snapshot. Maintenance notices are recorded separately from build holds. |

## Checks and limitations

The release was checked locally with Gitleaks 8.30.1 in redacted mode across the kit's reachable history and the four upstream Git bundles. The kit-history matches were Cargo checksum metadata and upstream SQLite C macros and constants. Source inspection identified no live credential in those matches. Company photographs, signing credentials and private registry configuration were excluded from the published intake.

ClamAV checks the original crate archives and the new helper distributions. Its result covers the engine, signatures and files recorded in the [scan receipt](scan-receipt.json). A clean signature scan and an advisory snapshot cannot establish that every upstream build script is trustworthy. The native smoke tests exercise the six sample lockfiles. The actual features, inputs, native SDKs and private path dependencies of a company application still need testing with its own lockfile.

On a connected preparation machine, update the vulnerability snapshot with `python3 scripts/audit-crates.py`. Run `node scripts/verify.mjs` to verify the offline inventories. The advisory updater sends only public registry names and versions to OSV. [OSV API](https://google.github.io/osv.dev/api/) · [RustSec advisory database](https://rustsec.org/advisories/)
