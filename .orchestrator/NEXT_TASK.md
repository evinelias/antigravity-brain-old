# Task: Cross-Platform Open-Source Readiness Audit & Remediation

Perform a focused audit of the repository and implement all remaining cross-platform (Windows / Linux / macOS) open-source readiness fixes across documentation, `package.json`, `scripts/control-panel.ts`, `.gitignore`, and `scripts/brain-mcp.ts`.

---

## Step 1: Audit Existing Files First
Before making any edits, read and inspect the current contents of:
1. `README.md`
2. `package.json`
3. `.gitignore`
4. `scripts/lib/platform.ts`
5. `scripts/setup.ts` and `setup.sh`
6. `scripts/control-panel.ts`
7. `scripts/brain-mcp.ts`

Identify every Windows-only assumption, undocumented cross-platform feature, missing npm/bun script, ignored-file gap, and MCP edge case. Do **not** guess file contents or symbols—base every change strictly on what is on disk.

---

## Step 2: Implement Concrete Fixes

### 1. `README.md` — Cross-Platform Quick Start & Feature Parity
Update `README.md` so a new contributor on Windows, Linux, or macOS can clone and run the stack without guesswork:
- **Quick Start**: Document all three entry points clearly:
  - **Windows**: `setup.bat` (or `powershell -ExecutionPolicy Bypass -File setup.ps1`) and `start.bat` / `stop.bat`
  - **Linux / macOS**: `chmod +x setup.sh && ./setup.sh`
  - **Universal (Bun)**: `bun run setup`, `bun run start`, `bun run stop`, `bun run status`
- **Architecture & Tooling Updates**: Document `scripts/lib/platform.ts`, `scripts/setup.ts`, dual-combo routing (`brain-think` vs `brain-code`), and the MCP tools (`check_brain_status`, `consult_brain`, `consult_brain_apply` including `===FILE:===`, `===PATCH:===` surgical diffs, and `verifyCmd` / `maxRepairAttempts`).
- Keep security/local-only notes intact (`127.0.0.1`-only binding, no secrets committed).

### 2. `package.json` — Standard Cross-Platform Scripts
Audit `package.json` and ensure clean, cross-platform `scripts` entries exist and work with Bun on Windows, Linux, and macOS:
- `setup`: runs `bun run scripts/setup.ts`
- `start`: starts the stack / control panel via Bun (e.g., `bun run scripts/control-panel.ts` or cross-platform launcher)
- `stop`: cleanly stops running stack processes via a cross-platform Bun invocation (calling `scripts/lib/platform.ts` or an explicit `--stop` / CLI flag if needed—avoid Windows-only `taskkill` in `package.json`)
- `status`: queries `http://127.0.0.1:20129/api/status` or runs a cross-platform status check script
- Keep any existing scripts/dependencies intact unless broken.

### 3. `scripts/control-panel.ts` — Remove Remaining Windows Hardcoding via `scripts/lib/platform.ts`
Audit `scripts/control-panel.ts` for any remaining Windows-specific assumptions and route them through `scripts/lib/platform.ts` (extending `scripts/lib/platform.ts` only if a genuinely missing cross-platform helper is required):
- Binary names / extensions (`.exe` / `.cmd` resolution via `platform.ts`).
- Process spawning, PID detection, port-owner inspection, and clean shutdown (`taskkill` / `Stop-Process` / `powershell` vs POSIX `kill` / `lsof` / `ss` / `ps`).
- Browser / login-profile launch paths and environment variables (`LOCALAPPDATA`, `APPDATA`, `TEMP`, `TMP`, `XDG_*`, `HOME` vs `USERPROFILE`).
- Path separators or drive-letter assumptions (`D:\...` hardcoded fallbacks must remain safe on POSIX while preserving `D:` isolation on Windows).
- Ensure `127.0.0.1` binding is strictly preserved for all services.

### 4. `.gitignore` — Complete Runtime & Secret Coverage
Audit `.gitignore` against all runtime artifacts created by `setup.*`, `control-panel.ts`, `brain-mcp.ts`, and `.*-data/` directories:
- Ensure coverage for:
  - `.env`, `.env.*` (except any explicit `.env.example` if present)
  - `.*-data/` (`.omniroute-data/`, `.aistudio2api-data/`, `.gemini-web2api-data/`)
  - `.tmp-runtime/`
  - `.orchestrator/history/` (including `backups/`), `.orchestrator/NEXT_TASK.md`, `.orchestrator/HANDOUT.md` (verify whether repo tracks or ignores `.orchestrator/` runtime files—do not break tracked template/memory files if intentionally tracked, only ignore ephemeral runtime/backup artifacts)
  - `*.pid`, `*.log`, `logs/`, `tmp/`, `tools/` downloaded binaries (preserving any tracked helper configs/scripts if applicable; verify with `git status` / `git ls-files` before ignoring tracked paths!)
  - OS junk (`.DS_Store`, `Thumbs.db`)

### 5. `scripts/brain-mcp.ts` — Audit & Fix Remaining Cross-Platform / MCP Gaps
Inspect `scripts/brain-mcp.ts` thoroughly and fix any remaining gaps, including:
- **Cross-platform paths & bridge resolution**: Ensure `resolveBridgePath()`, `ensureOrchestratorWorkspace()`, and backup/history paths work cleanly on Windows, Linux, and macOS (handling `HOME` vs `USERPROFILE`, `APPDATA` / `~/.config`, and POSIX/Windows path normalization in `resolveSafeTargetPath`).
- **`verifyCmd` execution portability**: Ensure `verifyCmd` spawns via the appropriate shell (`cmd.exe /d /s /c` on Windows vs `/bin/sh -c` or `$SHELL` on POSIX) or `scripts/lib/platform.ts`, captures bounded stdout/stderr cleanly, and respects timeouts.
- **`===PATCH:===` & `===FILE:===` robustness**: Check line-ending normalization (`\r\n` vs `\n`) during `applyPatchBlocks` so patches generated by LLMs with `\n` apply reliably to CRLF files on Windows (and vice-versa) without corrupting line endings, and verify rollback/backup behavior on failure.
- **Combo / model validation & error reporting**: Ensure `consult_brain` / `consult_brain_apply` handle missing bridge file, unreachable `127.0.0.1:20128`, and non-200 responses with clear actionable errors (no leaked tokens/keys).

---

## Step 3: Verification (Must Run and Report Exact Outputs)
Run the following checks and capture exact pass/fail results (redact any secrets if encountered):
1. **TypeScript / Bun check**:
   - Run `bun build --no-bundle scripts/control-panel.ts --outdir .tmp-runtime/check` (or `bunx tsc --noEmit` if `tsconfig.json` exists) and `bun build --no-bundle scripts/brain-mcp.ts --outdir .tmp-runtime/check` (clean up `.tmp-runtime/check` afterward).
2. **Setup dry-run**:
   - Run `bun run setup -- --dry-run` (or `bun run scripts/setup.ts --dry-run`) and verify exit code `0`.
3. **Package scripts verification**:
   - Verify `package.json` parses cleanly and test `bun run status` (or document expected behavior if stack is stopped).
4. **MCP smoke check**:
   - Verify `scripts/brain-mcp.ts` starts over stdio and responds to `tools/list` + `check_brain_status` (or unit-check `parsePatchBlocks`, `resolveSafeTargetPath`, `parseOrchestratorStatus` via `bun test` / inline Bun verification script).
5. **Git hygiene & `.gitignore` check**:
   - Run `git status --short` and verify no `.env`, `.*-data/`, `*.pid`, `*.log`, `.tmp-runtime/`, or secrets appear as untracked/staged.

---

## Constraints
- Never bind any service to `0.0.0.0` (strictly `127.0.0.1`).
- Never write caches, temp files, or binaries to `C:` on Windows.
- Do not touch Google accounts, browser cookies, or Antigravity OAuth/settings.
- Do not commit secrets, tokens, or `.*-data/` files.
- Keep edits scoped strictly to the files audited above (`README.md`, `package.json`, `.gitignore`, `scripts/lib/platform.ts`, `scripts/control-panel.ts`, `scripts/brain-mcp.ts`, and `scripts/setup.ts` only if needed for `--dry-run` / `package.json` wiring).

Write a concise, factual summary of all audit findings, files modified, and exact verification outputs to `handout.md` / `.orchestrator/HANDOUT.md`.

ORCHESTRATOR_STATUS: CONTINUE
