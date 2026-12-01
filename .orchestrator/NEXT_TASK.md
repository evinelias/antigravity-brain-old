**Recommendation:** Use the **smart bootstrap installer (`setup.ps1` / `setup.bat`)**. Packing multiple third-party Go/Node binaries and a native SQLite addon into a single unsigned `.exe` creates severe friction on Windows and breaks upstream maintainability.

### Packaging Comparison

| Dimension | Single Bundled `.exe` | Smart Bootstrap Installer (`setup.ps1` / `setup.bat`) |
| :--- | :--- | :--- |
| **Windows Defender / SmartScreen** | **High risk.** Unsigned self-extracting executables that unpack and spawn nested `.exe` binaries (`aistudio2api`, `gemini-web2api-go`) and localhost listeners frequently trigger SmartScreen and heuristic AV quarantines. | **Low risk.** Transparent, auditable PowerShell/batch scripts plus official upstream release binaries from GitHub and npm. |
| **Native Addon (`better-sqlite3`)** | **Fragile.** `better-sqlite3.node` is a C++ N-API binary tied to Node ABI and architecture; single-file packers (`bun build --compile`, `pkg`) struggle to bundle/extract native `.node` addons reliably without temp-dir extraction hacks. | **Reliable.** `npm install` inside `tools/omniroute/` pulls the exact prebuild (or compiles) for the user's installed Node.js ABI automatically. |
| **Licensing & Upstream Updates** | **High maintenance.** Redistributing third-party binaries requires bundling all upstream licenses/notices and rebuilding + re-uploading a massive binary whenever `omniroute`, `AIStudio2API`, or `gemini-web2api-go` ships a fix. | **Clean & current.** Repo stays tiny and contains only your source code; users pull upstream releases directly from official repos, and `setup.ps1 -Update` can bump dependencies in seconds. |
| **Drive Isolation (`C:` / `D:`)** | **Leaks to `C:`.** Most single-EXE packers extract embedded payloads and native `.node` modules into `%TEMP%` (usually `C:\Users\...\AppData\Local\Temp`) at runtime. | **Strict isolation.** Installs everything relative to `$PSScriptRoot` (`tools/`, `.*-data/`, `.tmp-runtime/`) with `TEMP`/`TMP` and `npm_config_cache` pinned to the project drive. |

### Practical Distribution Architecture for Open Source

- **Keep the repository binary-free:** Exclude `tools/`, `.*-data/`, and `.tmp-runtime/` in `.gitignore` so clones stay fast and clean.
- **Pin known-good versions with SHA-256 verification:** Store tested versions (e.g., `omniroute@3.8.54`, `AIStudio2API v0.3.16`, `gemini-web2api-go v4.33.1`) in a small manifest (such as `tools-manifest.json`) read by `setup.ps1`, with an optional `-Latest` flag for bleeding-edge updates.
- **Isolate all package caches to the repo root:** Set `npm_config_cache`, `TEMP`, and `TMP` to `<repo>\.tmp-runtime\` inside `setup.ps1` before running `npm install` or extracting GitHub Release archives so `C:` is never touched.
- **Verify prerequisites gracefully:** Detect `bun` and `node` (and offer to install or print exact `winget`/`scoop` one-liners if missing), then run `setup.ps1 -DryRun` in CI on `windows-latest` to catch regressions.
- **Optional future step:** Once stable, publish a thin GitHub Release ZIP containing only the repo scripts + `setup.bat` (or a Scoop manifest) rather than a fat single `.exe`.

ORCHESTRATOR_STATUS: DONE
