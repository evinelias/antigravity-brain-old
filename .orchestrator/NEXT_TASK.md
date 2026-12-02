# Phase 16: Final Open-Source Hygiene, Portability & Repo Readiness Cleanup

Phase 15 (worker neutrality, `brain-code` routing visibility, and `bun test` coverage) is verified and complete. However, the open-source hygiene audit surfaced concrete remaining cleanup and verification gaps in the tracked repository files. Complete the following bounded cleanup and verification pass.

## 1. Remove Author-Specific Machine Assumptions from Tracked Docs
- Update `.orchestrator/MEMORY.md` so it reflects the current cross-platform open-source architecture rather than an author-specific workstation:
  - Replace hardcoded `C:` / `D:` drive-letter narrative (e.g., `C: is disk-constrained (0.00 GB free)`, `D:-isolated runtime`, `local D: install`, `tools/omniroute/node_modules/.bin/omniroute.cmd`, `.exe`-only references) with portable, repo-relative phrasing (e.g., repo-isolated runtime and data directories under the project root, cross-platform Bun/Node binaries via `scripts/lib/platform.ts` and `scripts/setup.ts`).
  - Keep accurate historical milestone summaries concise without machine-specific drive letters or local paths.
- Ensure `.orchestrator/HANDOUT.md` and `README.md` do not reference personal local clone paths or machine-specific drive letters.

## 2. Verify Open-Source Repository Essentials
- **`.gitignore` audit**: Verify `.gitignore` explicitly excludes all runtime state, credentials, and temporary artifacts:
  - `.env`, `.env.*`
  - `.omniroute-data/`, `.aistudio2api-data/`, `.gemini-web2api-data/`
  - `.tmp-runtime/`
  - `.orchestrator/history/`
  - `tools/`, `node_modules/`
  - Add any missing entries without removing existing valid ignores.
- **License check**: Check whether a `LICENSE` file exists at the repo root and whether `package.json` declares a matching `license` field.
  - If `LICENSE` is missing, do **not** invent a license silently—record it explicitly under a "Human Decision Needed" note in `HANDOUT.md` so the maintainer can choose the license (e.g., MIT vs. Apache-2.0).
- **Config portability**: Inspect `.agents/mcp_config.json` and `README.md` to confirm zero hardcoded absolute paths, usernames, or OS-specific drive letters.

## 3. Run Expanded Hygiene & Regression Verification
Run all of the following checks after edits and record exact exit codes and sanitized outputs in `.orchestrator/HANDOUT.md`:
1. **Tracked-file hygiene scan** (case-insensitive) across all `git ls-files`:
   - Personal paths / drive letters: `C:\`, `D:\`, `\b[CD]:/`, `C:\Users`, `Users/`, personal username strings (excluding public repo URLs `[github.com/evinelias/antigravity-brain](https://github.com/evinelias/antigravity-brain)`).
   - Secrets / credentials patterns: `AIza`, `sk-`, `ghp_`, `Bearer `, private keys, raw cookie values (`__Secure-1PSID`, etc. — distinguish harmless parser/redaction code references from actual secret values).
   - Confirm `git ls-files` contains zero `.env`, `.*-data/`, `.tmp-runtime/`, or `.orchestrator/history/` files.
2. **Git history sanity check (read-only)**:
   - Run a read-only check for actual secret prefixes (`AIza`, `sk-`, `ghp_`, `BEGIN PRIVATE KEY`) in git history. Do **not** rewrite git history or force-push; simply report whether history is clean of secrets (noting that old path strings in prior commits are left intact for human decision).
3. **Regression checks**:
   - `bun test scripts/__tests__/brain-system.test.ts`
   - `bun build --no-bundle --target=bun scripts/control-panel.ts scripts/control-panel-ui.ts scripts/setup.ts scripts/brain-mcp.ts scripts/brain-runner.ts`
   - `bun run scripts/setup.ts --dry-run`
4. **Git state**:
   - Commit the verified hygiene edits cleanly (`git status --short` clean) and record the resulting commit hash in `.orchestrator/HANDOUT.md`.

## Acceptance Criteria
- Zero author-specific drive letters (`C:`, `D:`) or local machine paths remain in tracked docs/configs (aside from documented public repo URLs or code-level regex/redaction patterns).
- `.gitignore` covers all runtime/secret directories and zero runtime/secret files are tracked.
- All unit tests, `bun build`, and `setup.ts --dry-run` pass with exit code `0`.
- `.orchestrator/HANDOUT.md` records the post-edit commit hash, hygiene scan results, read-only history secret check, and `LICENSE` status.

ORCHESTRATOR_STATUS: CONTINUE
