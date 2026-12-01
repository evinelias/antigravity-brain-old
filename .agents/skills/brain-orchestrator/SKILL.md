---
name: brain-orchestrator
description: Autonomous worker loop for executing scoped tasks from OmniRoute's brain-combo via .orchestrator/MEMORY.md, .orchestrator/NEXT_TASK.md, and the consult_brain MCP tool. Trigger when running the OmniRoute brain orchestration loop or continuing from NEXT_TASK.md.
---

# Brain Orchestrator Worker Loop

Follow this strict loop on every autonomous turn (runs until `ORCHESTRATOR_STATUS: DONE` or `NEED_HUMAN`):

0. **Ensure Brain Stack & MCP Pre-Flight**:
   - Run `pwsh -NoProfile -File "D:\Antigravity MCP\scripts\ensure-brain-stack.ps1"` before calling `consult_brain` or `check_brain_status`.
   - If the stack is offline, it boots `control-panel.ts` (`127.0.0.1:20129`), OmniRoute (`20128`), `gemini-web2api-go` (`8083`), and `AIStudio2API` (`2048`) in the background on `D:` without opening a browser window. Only halt with `NEED_HUMAN` if OmniRoute (`127.0.0.1:20128`) remains unreachable or bridge config is missing.
   - If native `consult_brain` / `check_brain_status` MCP tools are not yet exposed in the current IDE session, invoke `D:\Antigravity MCP\scripts\brain-mcp.ts` via a one-shot Bun stdio MCP client (`@modelcontextprotocol/sdk/client/stdio.js` with `cwd: process.cwd()`), and note that `mcp_config.json` is configured (an IDE MCP refresh exposes native tools).

1. **Auto-Bootstrap & Read Shared Memory**:
   - If `.orchestrator/` (`MEMORY.md`, `HANDOUT.md`, `NEXT_TASK.md`) is missing in the active repository, **do not halt**: `consult_brain` auto-bootstraps `.orchestrator/` idempotently. On a brand-new repo, seed brief context from `README.md`/`package.json` if helpful and call `consult_brain` with the user's goal (passing `workspaceRoot`) to generate the first `NEXT_TASK.md`.
   - Read `.orchestrator/MEMORY.md` to load project stack, architecture decisions, and active constraints.
   - Read `.orchestrator/NEXT_TASK.md` to get the current scoped assignment.

2. **Execute & Verify**:
   - Implement strictly the scoped changes requested in `.orchestrator/NEXT_TASK.md`.
   - **Model & code-edit routing**: Use `consult_brain` with `model: "brain-think"` for planning and reviews. For code changes, use `consult_brain_apply` with `model: "brain-code"`, `verifyCmd`, and `maxRepairAttempts: 2`, preferring `===PATCH:===` for surgical edits to existing files and `===FILE:===` for new files or large rewrites (`>150` lines / multi-file scaffolds) so `brain-mcp.ts` streams with progress heartbeats and writes directly to disk.
   - **Zero-waste verification**: After `consult_brain_apply` succeeds, do **not** read back or rewrite the full file contents; inspect the returned compact manifest and immediately run build/typecheck/tests on the applied files. If `consult_brain_apply` reports `UnclosedBlock` or `RejectedPaths`, retry with a narrower `targetFiles` subset rather than repeating blindly.
   - Run the relevant verification checks (typecheck, tests, lint, or smoke tests) and capture real outputs.

3. **Write Execution Report**:
   - Write a concise execution report (including Status, Files Created/Modified, Verification Outputs, and Deviations/Blockers) identically to both `handout.md` and `.orchestrator/HANDOUT.md`.

4. **Consult Brain for Next Task**:
   - Call `consult_brain` with `model: "brain-think"` (passing `turn`, `workspaceRoot`, and a concise `note`) to send `MEMORY.md` + `HANDOUT.md` to OmniRoute and write the next master prompt into `.orchestrator/NEXT_TASK.md`.

5. **Check Stop Conditions**:
   - **Halt immediately** if the final non-empty status line is `ORCHESTRATOR_STATUS: DONE` or `ORCHESTRATOR_STATUS: NEED_HUMAN`.
   - **Fail-safe halt**: If the status line is missing or malformed (`INVALID_OR_MISSING`), treat it as `NEED_HUMAN` and halt immediately—never loop blindly.
   - Before stopping for any reason, ensure the final execution report is written identically to `handout.md` and `.orchestrator/HANDOUT.md`.
   - On `ORCHESTRATOR_STATUS: CONTINUE` (with `shouldStop: false`), proceed to the next turn starting at Step 1 until the actual task is complete.
