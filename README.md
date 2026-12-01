# Antigravity Brain Orchestrator

A local-first, web-first AI orchestration stack for Antigravity IDE. It connects **OmniRoute** (`127.0.0.1:20128`), **Gemini Web (`gemini-web2api-go`)** (`127.0.0.1:8083`), and **AIStudio2API** (`127.0.0.1:2048`) behind a sleek **Control Panel** (`127.0.0.1:20129`) and an MCP server (`scripts/brain-mcp.ts`) with zero hardcoded secrets.

## Architecture

- **Control Panel (`http://127.0.0.1:20129`)**: Guided 1–2–3 onboarding, live service health, quota/routing telemetry, and zero-config MCP key provisioning (`.omniroute-data/mcp-bridge.json`).
- **OmniRoute (`http://127.0.0.1:20128`)**: Priority failover router (`brain-combo`):
  1. **Primary**: `Gemini Web Local/gemini-4-neon-thinking` (`127.0.0.1:8083`)
  2. **Secondary**: `AIStudio Local/gemini-4-hydrogen` (`127.0.0.1:2048`, `FIRST_EVENT_TIMEOUT=15`)
- **MCP Server (`scripts/brain-mcp.ts`)**: Exposes `check_brain_status`, `consult_brain`, and `consult_brain_apply` (streaming SSE + 5s MCP progress heartbeats + direct-to-disk file application with `.orchestrator/history/backups/`).

## Prerequisites

- **Windows 10/11** with **PowerShell** (`powershell` or `pwsh`)
- **Bun** (`>= 1.1`) and **Node.js** (`>= 20`)
- Local binaries placed under `tools/` (gitignored):
  - `tools/omniroute/` (`omniroute`)
  - `tools/aistudio2api/aistudio2api.exe`
  - `tools/gemini-web2api/gemini-web2api-go.exe`

## One-Click / One-Command Quick Start

1. Double-click **`setup.bat`** (or run in PowerShell):
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
   ```
   This checks prerequisites, initializes `.orchestrator/`, registers `brain-orchestrator` in `%USERPROFILE%\.gemini\config\mcp_config.json` (non-destructively with backup), syncs the global `/brain-orchestrator` skill, and launches the stack.
2. Open **`http://127.0.0.1:20129`** and follow the **1–2–3 Guided Setup** to connect your **Secondary Google Account B** for Gemini Web and AI Studio.
3. In **Antigravity IDE**, click **Refresh** under **Manage MCP Servers**, then invoke `/brain-orchestrator` in any workspace!

## MCP Tools

| Tool | Purpose |
| :--- | :--- |
| `check_brain_status` | Verifies OmniRoute reachability, `mcp-bridge.json` auth, and `brain-combo` readiness. |
| `consult_brain` | Sends `.orchestrator/MEMORY.md` + `HANDOUT.md` to OmniRoute, writes `.orchestrator/NEXT_TASK.md`, and returns stop-guardrail metadata. |
| `consult_brain_apply` | Streams code generation with 5s MCP progress heartbeats, writes `===FILE:...===` blocks directly to disk (with path-safety + backups), and returns a compact manifest. |

## Security & Privacy

- All services bind strictly to **`127.0.0.1`** (never `0.0.0.0`).
- `.env*`, `.*-data/`, `.tmp-runtime/`, `.orchestrator/history/`, and local binaries are excluded in `.gitignore`.
- `mcp_config.json` contains **zero raw secrets**—tokens are auto-provisioned locally in `.omniroute-data/mcp-bridge.json`.

## Troubleshooting

- **Tools missing in Antigravity IDE**: Open `…` → **MCP Servers** → **Manage MCP Servers** → **Refresh**, then start a new chat.
- **Setup dry run**: Run `powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1 -DryRun` to preview changes without modifying `%USERPROFILE%`.
- **Clean shutdown**: Double-click `stop.bat`.
