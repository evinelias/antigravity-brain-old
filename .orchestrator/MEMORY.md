# Project Memory

## Project Stack
- **Runtime**: Bun (`1.4.4`) + Node.js (`v24.4.1`) on Windows
- **Control Panel**: `scripts/control-panel.ts` (`Bun.serve` on `http://127.0.0.1:20129`) + `scripts/control-panel-ui.ts` (`renderControlPanelHtml()` dark/glass UI with 1–2–3 onboarding stepper), launched via `start.bat` / stopped via `stop.bat`
- **One-Click Setup**: `setup.bat` / `setup.ps1` (`-DryRun`, `-NoStart`) for portable prerequisite checks, non-destructive `mcp_config.json` registration, and global `SKILL.md` sync.
- **Orchestrator**: OmniRoute (`3.8.54`, local `D:` install at `tools/omniroute/node_modules/.bin/omniroute.cmd`, `http://127.0.0.1:20128`)
- **Web Providers (Phase 2/3 — Web-First)**:
  - `AIStudio2API` (`v0.3.16`, `tools/aistudio2api/aistudio2api.exe`, `http://127.0.0.1:2048`, data in `.aistudio2api-data/`)
  - `gemini-web2api-go` (`v4.33.1`, `tools/gemini-web2api/gemini-web2api-go.exe`, `http://127.0.0.1:8083`, config/DB in `.gemini-web2api-data/`)
- **Routing Strategy**: **LIVE & VERIFIED** Web-first (`gemini-web2api-go` `gemini-4-neon-thinking` primary → `AIStudio2API` `gemini-4-hydrogen` secondary with `FIRST_EVENT_TIMEOUT=15` in `.aistudio2api-data/.env`) inside OmniRoute `brain-combo`; official Gemini API key deferred to optional Priority 3.
- **Live Telemetry**: `GET http://127.0.0.1:20129/api/status` aggregates upstream status/telemetry concurrently via `Promise.allSettled` (`2500 ms` per-request timeout) with a `4000 ms` TTL cache + in-flight deduplication (`?fresh=1` bypass, returns `cached`, `generatedAt`, `latencyMs`).
- **Loop Stop Guardrails**: `scripts/brain-mcp.ts` (`consult_brain`) parses the final non-empty line via `parseOrchestratorStatus()` and evaluates `evaluateStopGuardrail(status, turn, maxTurns)` to return `ShouldStop`, `StopReason`, and `Turn` (halting on `DONE`, `NEED_HUMAN`, `INVALID_OR_MISSING`, or optional `maxTurns` if provided; unlimited by default).
- **MCP Server**: TypeScript (`scripts/brain-mcp.ts`) using `@modelcontextprotocol/sdk` (`StdioServerTransport`) and `zod` (auto-reads `.omniroute-data/mcp-bridge.json`, streams via `streamOmniRouteCompletion` with `5000 ms` MCP `notifications/progress` heartbeats and `300s` default timeout, and provides `check_brain_status`, `consult_brain`, and `consult_brain_apply` for direct-to-disk `===FILE:===` application with path-traversal protection and `.orchestrator/history/backups/`).
- **Workspace Structure**:
  - `start.bat` / `stop.bat` — One-click launch and clean shutdown for the full local Brain stack
  - `.agents/mcp_config.json` — Antigravity MCP server configuration (`brain-orchestrator`)
  - `.agents/skills/brain-orchestrator/SKILL.md` — Worker loop skill
  - `.orchestrator/` — Shared memory (`MEMORY.md`, `NEXT_TASK.md`, `HANDOUT.md`, `history/`)
  - `.omniroute-data/`, `.aistudio2api-data/`, `.gemini-web2api-data/` — Local service state, DBs, and `mcp-bridge.json` on `D:` (gitignored)
  - `tools/` — Local `D:` binaries (`omniroute/`, `aistudio2api/`, `gemini-web2api/`)
  - `scripts/` — Hardened launchers, CLI wrappers, `control-panel.ts`, `check-brain-stack.ps1`, and `brain-mcp.ts`
  - `handout.md` — Root execution handout

## Architecture Decisions
- **Localhost-only binding**: All services bind strictly to `127.0.0.1` (`20129`, `20128`, `2048`, `8083`, `9225` temporary Chrome CDP), never `0.0.0.0`.
- **D:-isolated runtime**: All binaries, data dirs, `TEMP`/`TMP`, `XDG_*`, `LOCALAPPDATA`/`APPDATA`, browser login profile (`.tmp-runtime/gemini-login-profile`), logs, and caches stay on `D:` so `C:` is never touched.
- **Zero-config MCP bridge**: `control-panel.ts` auto-mints an `antigravity-mcp` key in OmniRoute and writes `.omniroute-data/mcp-bridge.json`; `brain-mcp.ts` reads it automatically without modifying `.agents/mcp_config.json`.
- **File-backed memory loop**: State is passed via `.orchestrator/MEMORY.md`, `.orchestrator/NEXT_TASK.md`, and `handout.md` / `.orchestrator/HANDOUT.md`, with timestamped snapshots archived in `.orchestrator/history/`.

## Active Constraints
- `C:` is disk-constrained (`0.00 GB` free); never write downloads, caches, Go modules, browser binaries, SQLite DBs, or temp files to `C:`.
- Do NOT log into Google accounts, scrape browser cookies, or touch Antigravity OAuth/settings.
- Do NOT enable OmniRoute's built-in admin MCP or MITM/TPROXY modes.
- Never commit `.env`, `.env.local`, `.*-data/`, `.orchestrator/history/`, or raw API/admin tokens/passwords/cookies.
- Autonomous worker loop runs until `ORCHESTRATOR_STATUS: DONE` or `NEED_HUMAN` (or fail-safe halt on missing/malformed status).

## Completed Milestones
- Phase 1: Scaffolded OmniRoute Brain MCP (`scripts/brain-mcp.ts`), shared memory (`.orchestrator/`), hardened launchers, `.agents/mcp_config.json`, and `brain-orchestrator` skill.
- Phase 1.5: Installed `omniroute@3.8.54` locally in `tools/omniroute/` on `D:`, pinned `DATA_DIR` to `.omniroute-data/`, added `scripts/omniroute-cli.ps1`, and verified `omniroute doctor` + offline `check_brain_status` MCP tool call.
- Phase 2: Staged `AIStudio2API v0.3.16` (`127.0.0.1:2048`) and `gemini-web2api-go v4.33.1` (`127.0.0.1:8083`) on `D:`, added `scripts/check-brain-stack.ps1`, and verified `better-sqlite3` Node v24 load + `gemini-web2api-go` localhost boot.
- Phase 3: Built `scripts/control-panel.ts` (`127.0.0.1:20129`), `start.bat`, `stop.bat`, upgraded `scripts/brain-mcp.ts` with `mcp-bridge.json` auto-sync, and verified full stack boot, auto-minted MCP key, and clean shutdown.
- Phase 4: Web-First Brain Stack **LIVE & VERIFIED** (`check_brain_status` + `consult_brain` end-to-end turn via `gemini-4-neon-thinking` in `18,287 ms`, `.orchestrator/NEXT_TASK.md` + `.orchestrator/history/` archived, `ORCHESTRATOR_STATUS: DONE`).
- Phase 5: Consolidated `AIStudio2API` `.env` & auth into `.aistudio2api-data/` (`FIRST_EVENT_TIMEOUT=15`), probed `2048` streaming models (`gemini-4-hydrogen` `HTTP 200` `TTFT 6040ms`), updated `brain-combo` (`gemini-4-neon-thinking` -> `gemini-4-hydrogen`), added live **Quota & Routing Order** telemetry to `control-panel.ts` (`127.0.0.1:20129`), and verified `check_brain_status` + `consult_brain` (`19,211 ms`, `ORCHESTRATOR_STATUS: DONE`) via `scripts/brain-mcp.ts` stdio MCP client.
- Phase 6: Hardened `brain-orchestrator` stop/handoff guardrails (`parseOrchestratorStatus`, `evaluateStopGuardrail`, `turn`/`maxTurns` in `scripts/brain-mcp.ts`, fail-safe `NEED_HUMAN` on missing/malformed status in `SKILL.md`) and optimized `GET /api/status` with `Promise.allSettled` (`2500 ms` timeouts), `4000 ms` TTL cache, in-flight deduplication, and `?fresh=1` bypass (`0.29 ms` cached wall latency).
- Phase 7: Enabled cross-repo portability—registered `brain-orchestrator` in global `C:\Users\EVIN\.gemini\config\mcp_config.json` (with `OMNIROUTE_BRIDGE_PATH` + `OMNIROUTE_BASE_URL`, zero secrets), upgraded `scripts/brain-mcp.ts` with `resolveBridgePath()` + idempotent `ensureOrchestratorWorkspace(workspaceRoot?)`, and synced `SKILL.md` across workspace and global (`~/.gemini/config/skills/brain-orchestrator/SKILL.md`, SHA-256 verified) with IDE-not-refreshed fallback and `.orchestrator/` auto-bootstrap.
- Phase 8: Eliminated 60s MCP timeouts and large-file token waste—bumped `.gemini-web2api-data/config.json` `request_timeout_sec` (`180 -> 300`), added `streamOmniRouteCompletion` with `5000 ms` MCP `notifications/progress` heartbeats (`300s` timeout), added `parseFileBlocks` / `resolveSafeTargetPath` / `applyFileBlocks` + `consult_brain_apply` MCP tool, and synced `SKILL.md` (SHA-256 verified).
- Phase 9: Open-source readiness & UI redesign—used `consult_brain_apply` to generate `scripts/control-panel-ui.ts` (`468 lines`, sleek dark/glass UI with 1–2–3 guided onboarding), `setup.ps1` (`306 lines`, `-DryRun`/`-NoStart`), and `setup.bat`, wired `renderControlPanelHtml()` into `scripts/control-panel.ts`, authored `README.md`, and verified live `127.0.0.1:20129` + `setup.ps1 -DryRun` + hygiene scan.
- Phase 10: Dual-combo routing (`brain-think` = Neon-thinking primary, `brain-code` = AI Studio Hydrogen primary -> Gemini Web fallback) in `scripts/control-panel.ts`, plus `===PATCH:===` surgical diffs (`parsePatchBlocks`, `applyPatchBlocks`) and `verifyCmd` + `maxRepairAttempts` auto-repair in `scripts/brain-mcp.ts`.
- Phase 11–14: Added standalone headless `scripts/brain-runner.ts` (0% IDE quota), cross-platform `scripts/lib/platform.ts` + `scripts/setup.ts` (`bun add` omniroute + GitHub Release auto-download for `aistudio2api` & `gemini-web2api-go`), zero-prereq `install.ps1` / `install.sh`, `idleTimeout: 120`, and `consult_brain_apply` repair-loop file-snapshot + `NEED_HUMAN` guardrails.
- Phase 15: Enforced strict worker neutrality (`SKILL.md` + `sanitizeWorkerNote` in `scripts/brain-mcp.ts`), added `computeComboRoutingState` (`PRIMARY` / `FALLBACK` / `UNAVAILABLE`) in `scripts/control-panel.ts` + UI badges in `scripts/control-panel-ui.ts` + `check_brain_status`, and added deterministic `bun test` suite (`scripts/__tests__/brain-system.test.ts`).
