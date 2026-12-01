import fs from "node:fs";
import path from "node:path";
import { getGeminiConfigDir, nodeBin, openUrl } from "./lib/platform.ts";

interface CliOptions {
  dryRun: boolean;
  noStart: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  let dryRun = false;
  let noStart = false;

  for (const arg of argv) {
    if (arg === "--dry-run" || arg === "-DryRun") {
      dryRun = true;
    } else if (arg === "--no-start" || arg === "-NoStart") {
      noStart = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log("Usage: bun run scripts/setup.ts [--dry-run] [--no-start]");
      process.exit(0);
    }
  }

  return { dryRun, noStart };
}

function logStep(step: string, message: string): void {
  console.log(`[setup][${step}] ${message}`);
}

function checkRuntime(cmd: string, args: string[]): { found: boolean; path: string | null; version: string } {
  const binPath = Bun.which(cmd);
  if (!binPath) {
    return { found: false, path: null, version: "" };
  }
  const res = Bun.spawnSync([binPath, ...args], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  const version = new TextDecoder().decode(res.stdout).trim() || new TextDecoder().decode(res.stderr).trim();
  return {
    found: res.exitCode === 0,
    path: binPath,
    version,
  };
}

function ensureDir(dirPath: string, dryRun: boolean): void {
  if (fs.existsSync(dirPath)) {
    return;
  }
  if (dryRun) {
    logStep("dry-run", `Would create directory: ${dirPath}`);
    return;
  }
  fs.mkdirSync(dirPath, { recursive: true });
}

function installOmniRoute(repoRoot: string, tmpRuntimeDir: string, dryRun: boolean): void {
  const omniDir = path.join(repoRoot, "tools", "omniroute");
  const omniBin = path.join(omniDir, "node_modules", ".bin", nodeBin("omniroute"));
  const omniPkg = path.join(omniDir, "node_modules", "omniroute", "package.json");

  if (fs.existsSync(omniBin) && fs.existsSync(omniPkg)) {
    logStep("omniroute", `Already installed at ${omniDir}`);
    return;
  }

  const npmCmd = nodeBin("npm");
  const npmPath = Bun.which(npmCmd);
  if (!npmPath) {
    throw new Error(`Required tool '${npmCmd}' was not found in PATH.`);
  }

  const npmCacheDir = path.join(tmpRuntimeDir, "npm-cache");
  const npmTmpDir = path.join(tmpRuntimeDir, "tmp");

  if (dryRun) {
    logStep(
      "dry-run",
      `Would install omniroute@3.8.54 into ${omniDir} (npm_config_cache=${npmCacheDir}, TEMP/TMP=${npmTmpDir})`
    );
    return;
  }

  ensureDir(omniDir, false);
  ensureDir(npmCacheDir, false);
  ensureDir(npmTmpDir, false);

  const pkgJsonPath = path.join(omniDir, "package.json");
  if (!fs.existsSync(pkgJsonPath)) {
    fs.writeFileSync(
      pkgJsonPath,
      JSON.stringify({ name: "omniroute-local", private: true }, null, 2) + "\n",
      "utf8"
    );
  }

  logStep("omniroute", `Installing omniroute@3.8.54 into ${omniDir}...`);
  const res = Bun.spawnSync(
    [npmPath, "install", "--no-audit", "--no-fund", "omniroute@3.8.54"],
    {
      cwd: omniDir,
      stdin: "ignore",
      stdout: "inherit",
      stderr: "inherit",
      env: {
        ...process.env,
        npm_config_cache: npmCacheDir,
        TEMP: npmTmpDir,
        TMP: npmTmpDir,
      },
    }
  );

  if (res.exitCode !== 0) {
    throw new Error(`npm install omniroute@3.8.54 failed with exit code ${res.exitCode}`);
  }
  logStep("omniroute", "Installed omniroute@3.8.54 successfully.");
}

function ensureOrchestratorWorkspace(repoRoot: string, dryRun: boolean): void {
  const orchDir = path.join(repoRoot, ".orchestrator");
  const historyDir = path.join(orchDir, "history");

  ensureDir(orchDir, dryRun);
  ensureDir(historyDir, dryRun);

  if (!dryRun) {
    logStep("workspace", `Verified ${orchDir} and ${historyDir} (existing files preserved).`);
  }
}

function upsertMcpConfig(repoRoot: string, geminiConfigDir: string, tmpRuntimeDir: string, dryRun: boolean): void {
  const mcpConfigPath = path.join(geminiConfigDir, "mcp_config.json");
  const backupPath = path.join(tmpRuntimeDir, "mcp_config.backup.json");
  const brainMcpScript = path.join(repoRoot, "scripts", "brain-mcp.ts");
  const bridgePath = path.join(repoRoot, ".omniroute-data", "mcp-bridge.json");

  let config: Record<string, unknown> = {};
  const exists = fs.existsSync(mcpConfigPath);

  if (exists) {
    const raw = fs.readFileSync(mcpConfigPath, "utf8").trim();
    if (raw.length > 0) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        config = parsed as Record<string, unknown>;
      } else {
        throw new Error(`Expected JSON object in ${mcpConfigPath}`);
      }
    }
  }

  const existingServers =
    config.mcpServers && typeof config.mcpServers === "object" && !Array.isArray(config.mcpServers)
      ? (config.mcpServers as Record<string, unknown>)
      : {};

  const bunPath = Bun.which("bun") ?? "bun";
  const updatedConfig: Record<string, unknown> = {
    ...config,
    mcpServers: {
      ...existingServers,
      "brain-orchestrator": {
        command: bunPath,
        args: ["run", brainMcpScript],
        env: {
          OMNIROUTE_BRIDGE_PATH: bridgePath,
          OMNIROUTE_BASE_URL: "http://127.0.0.1:20128",
        },
      },
    },
  };

  if (dryRun) {
    if (exists) {
      logStep("dry-run", `Would backup ${mcpConfigPath} to ${backupPath}`);
    }
    logStep("dry-run", `Would upsert 'brain-orchestrator' in ${mcpConfigPath}`);
    return;
  }

  ensureDir(geminiConfigDir, false);
  ensureDir(tmpRuntimeDir, false);

  if (exists) {
    fs.copyFileSync(mcpConfigPath, backupPath);
    logStep("mcp", `Backed up existing mcp_config.json to ${backupPath}`);
  }

  fs.writeFileSync(mcpConfigPath, JSON.stringify(updatedConfig, null, 2) + "\n", "utf8");
  logStep("mcp", `Upserted 'brain-orchestrator' in ${mcpConfigPath}`);
}

function syncSkillFile(repoRoot: string, geminiConfigDir: string, dryRun: boolean): void {
  const sourceSkill = path.join(repoRoot, ".agents", "skills", "brain-orchestrator", "SKILL.md");
  const targetDir = path.join(geminiConfigDir, "skills", "brain-orchestrator");
  const targetSkill = path.join(targetDir, "SKILL.md");

  if (!fs.existsSync(sourceSkill)) {
    logStep("skill", `Source skill not found at ${sourceSkill}; skipping sync.`);
    return;
  }

  if (dryRun) {
    logStep("dry-run", `Would sync ${sourceSkill} -> ${targetSkill}`);
    return;
  }

  ensureDir(targetDir, false);
  fs.copyFileSync(sourceSkill, targetSkill);
  logStep("skill", `Synced SKILL.md to ${targetSkill}`);
}

function startControlPanel(repoRoot: string): void {
  const controlPanelPath = path.join(repoRoot, "scripts", "control-panel.ts");
  if (!fs.existsSync(controlPanelPath)) {
    logStep("start", `Control panel script not found at ${controlPanelPath}`);
    return;
  }

  const bunPath = Bun.which("bun") ?? process.execPath;
  logStep("start", "Launching control panel on http://127.0.0.1:20129 ...");
  const child = Bun.spawn([bunPath, "run", controlPanelPath], {
    cwd: repoRoot,
    stdin: "ignore",
    stdout: "ignore",
    stderr: "ignore",
    detached: true,
  });
  child.unref();
  openUrl("http://127.0.0.1:20129");
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const repoRoot = path.resolve(import.meta.dir, "..");
  const tmpRuntimeDir = path.join(repoRoot, ".tmp-runtime");
  const geminiConfigDir = getGeminiConfigDir();

  logStep("init", `Repo root: ${repoRoot}`);
  logStep("init", `Platform: ${process.platform}-${process.arch}`);
  logStep("init", `Gemini config dir: ${geminiConfigDir}`);
  if (options.dryRun) {
    logStep("init", "Running in --dry-run mode (no changes will be written).");
  }

  const bunInfo = checkRuntime("bun", ["--version"]);
  if (!bunInfo.found) {
    throw new Error("Bun runtime not found in PATH. Install Bun >= 1.1 before running setup.");
  }
  logStep("check", `bun ${bunInfo.version} (${bunInfo.path})`);

  const nodeInfo = checkRuntime("node", ["--version"]);
  if (!nodeInfo.found) {
    throw new Error("Node.js runtime not found in PATH. Install Node.js >= 20 before running setup.");
  }
  logStep("check", `node ${nodeInfo.version} (${nodeInfo.path})`);

  ensureDir(tmpRuntimeDir, options.dryRun);
  installOmniRoute(repoRoot, tmpRuntimeDir, options.dryRun);
  ensureOrchestratorWorkspace(repoRoot, options.dryRun);
  upsertMcpConfig(repoRoot, geminiConfigDir, tmpRuntimeDir, options.dryRun);
  syncSkillFile(repoRoot, geminiConfigDir, options.dryRun);

  if (options.dryRun) {
    logStep("done", "Dry run complete.");
    return;
  }

  if (options.noStart) {
    logStep("done", "Setup complete (--no-start specified). Run 'bun run scripts/control-panel.ts' when ready.");
    return;
  }

  startControlPanel(repoRoot);
  logStep("done", "Setup complete.");
}

try {
  main();
} catch (error) {
  const msg = error instanceof Error ? error.message : String(error);
  console.error(`[setup][error] ${msg}`);
  process.exit(1);
}
