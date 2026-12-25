import process from "node:process";
import { createInterface } from "node:readline/promises";
import * as p from "@clack/prompts";
import { addCommand } from "./commands/add.js";
import { doctorCommand } from "./commands/doctor.js";
import { initCommand } from "./commands/init.js";
import { listCommand } from "./commands/list.js";
import { removeCommand } from "./commands/remove.js";
import { scaffoldCommand } from "./commands/scaffold.js";
import {
  SAFE_SKILL_NAME,
  skillsAddCommand,
  skillsInitCommand,
  skillsListCommand,
} from "./commands/skills.js";
import {
  InvalidWorkspaceManifestError,
  readWorkspaceManifest,
  type WorkspaceManifest,
} from "./core/manifest.js";
import { getCatzPaths } from "./core/paths.js";
import { listAvailableHarnesses } from "./core/registry.js";
import { inspectSafeCatzPath } from "./core/security.js";
import { printCatBanner, renderCatBanner, type CatMood } from "./mascot.js";
import { pathExists } from "./utils/filesystem.js";

type HubAction =
  | "init"
  | "scaffold"
  | "skills"
  | "ai-engineering"
  | "add"
  | "list"
  | "remove"
  | "doctor"
  | "exit";

interface WorkspaceSummary {
  initialized: boolean;
  unsafe: boolean;
  invalidManifest: boolean;
  installedNames: string[];
}

export function isInteractiveSession(args: string[]): boolean {
  return (
    Boolean(process.stdin.isTTY) &&
    Boolean(process.stdout.isTTY) &&
    !args.includes("--no-interactive") &&
    !process.env.CI
  );
}

async function inspectWorkspaceSummary(
  projectDir?: string,
): Promise<WorkspaceSummary> {
  const paths = getCatzPaths(projectDir);
  const catzSafe = await inspectSafeCatzPath(
    paths.projectDir,
    paths.catzDir,
    "directory",
  );
  const manifestSafe = await inspectSafeCatzPath(
    paths.projectDir,
    paths.manifestFile,
    "file",
  );

  if (!catzSafe.safe || !manifestSafe.safe) {
    return {
      initialized: false,
      unsafe: true,
      invalidManifest: false,
      installedNames: [],
    };
  }

  if (!(await pathExists(paths.manifestFile))) {
    return {
      initialized: false,
      unsafe: false,
      invalidManifest: false,
      installedNames: [],
    };
  }

  try {
    const manifest: WorkspaceManifest = await readWorkspaceManifest(
      paths.manifestFile,
    );
    return {
      initialized: true,
      unsafe: false,
      invalidManifest: false,
      installedNames: Object.keys(manifest.harnesses).sort(),
    };
  } catch (error) {
    if (error instanceof InvalidWorkspaceManifestError) {
      return {
        initialized: true,
        unsafe: false,
        invalidManifest: true,
        installedNames: [],
      };
    }
    throw error;
  }
}

function getBannerMood(summary: WorkspaceSummary): {
  mood: CatMood;
  subtitle: string;
} {
  if (summary.unsafe) {
    return {
      mood: "alert",
      subtitle: "Unsafe .catz workspace path detected.",
    };
  }
  if (summary.invalidManifest) {
    return {
      mood: "alert",
      subtitle: "Invalid .catz/catz.json manifest.",
    };
  }
  if (!summary.initialized) {
    return {
      mood: "happy",
      subtitle: "Workspace not initialized yet — let's set it up!",
    };
  }

  const count = summary.installedNames.length;
  const label = count === 1 ? "1 harness installed" : `${count} harnesses installed`;
  return {
    mood: "happy",
    subtitle: `Workspace ready (${label}).`,
  };
}

async function pauseForEnter(): Promise<void> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    await rl.question("\nPress Enter to return to the CATZ menu...");
  } finally {
    rl.close();
  }
}

export async function promptAddHarness(projectDir?: string): Promise<number> {
  const summary = await inspectWorkspaceSummary(projectDir);

  if (summary.unsafe || summary.invalidManifest || !summary.initialized) {
    return addCommand("", projectDir);
  }

  const available = listAvailableHarnesses().filter(
    (harness) => !summary.installedNames.includes(harness.name),
  );

  if (available.length === 0) {
    p.log.info("All built-in harnesses are already installed.");
    return 0;
  }

  const choice = await p.select({
    message: "Select a harness to install:",
    options: available.map((harness) => ({
      value: harness.name,
      label: harness.name,
      hint: `${harness.displayName} (v${harness.version})`,
    })),
  });

  if (p.isCancel(choice)) {
    p.cancel("Cancelled.");
    return 0;
  }

  console.log("");
  return addCommand(choice, projectDir);
}

export async function promptRemoveHarness(
  name?: string,
  options: { yes?: boolean; projectDir?: string } = {},
): Promise<number> {
  const summary = await inspectWorkspaceSummary(options.projectDir);

  if (summary.unsafe || summary.invalidManifest || !summary.initialized) {
    return removeCommand(name ?? "presentation", options.projectDir);
  }

  let targetName = name;

  if (!targetName) {
    if (summary.installedNames.length === 0) {
      p.log.info("No harnesses are currently installed.");
      return 0;
    }

    const choice = await p.select({
      message: "Select a harness to remove:",
      options: summary.installedNames.map((installed) => ({
        value: installed,
        label: installed,
      })),
    });

    if (p.isCancel(choice)) {
      p.cancel("Cancelled.");
      return 0;
    }

    targetName = choice;
  }

  if (!options.yes && summary.installedNames.includes(targetName)) {
    const confirmed = await p.confirm({
      message: `Remove ${targetName} from .catz/?`,
      initialValue: false,
    });

    if (p.isCancel(confirmed) || !confirmed) {
      p.cancel("Removal cancelled.");
      return 0;
    }
  }

  console.log("");
  return removeCommand(targetName, options.projectDir);
}

export async function promptScaffoldFolders(
  projectDir?: string,
): Promise<number> {
  const mode = await p.select<"standard" | "frontend" | "backend" | "custom">({
    message: "Choose project folder structure:",
    options: [
      {
        value: "standard",
        label: "Standard (frontend/ + backend/)",
        hint: "Vite + React + TS frontend & standard backend",
      },
      {
        value: "frontend",
        label: "Frontend only (Vite + React + TypeScript)",
        hint: "Create frontend/ using create-vite react-ts",
      },
      {
        value: "backend",
        label: "Backend only (Standard structure)",
        hint: "backend/src, routes, controllers, tests",
      },
      {
        value: "custom",
        label: "Custom folders",
        hint: "Enter your own folder names",
      },
    ],
  });

  if (p.isCancel(mode)) {
    p.cancel("Cancelled.");
    return 0;
  }

  if (mode === "standard") {
    console.log("");
    return scaffoldCommand(undefined, projectDir, {
      frontend: "vite-react-ts",
      backend: "standard",
    });
  }

  if (mode === "frontend") {
    console.log("");
    return scaffoldCommand(undefined, projectDir, {
      frontend: "vite-react-ts",
    });
  }

  if (mode === "backend") {
    console.log("");
    return scaffoldCommand(undefined, projectDir, {
      backend: "standard",
    });
  }

  const input = await p.text({
    message: "Enter folder names (space or comma separated):",
    placeholder: "frontend backend shared",
    validate(value) {
      if (!value || value.trim().length === 0) {
        return "Please enter at least one folder name.";
      }
      return undefined;
    },
  });

  if (p.isCancel(input)) {
    p.cancel("Cancelled.");
    return 0;
  }

  const folders = input
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  console.log("");
  return scaffoldCommand(folders, projectDir);
}

export async function promptSkillsMenu(
  projectDir?: string,
): Promise<number> {
  const choice = await p.select<"init" | "add" | "list">({
    message: "Agent skills (.agents/skills/):",
    options: [
      {
        value: "init",
        label: "Initialize .agents/skills/",
        hint: "Create .agents/skills/ with a blank SKILL.md template",
      },
      {
        value: "add",
        label: "Create a new skill",
        hint: "Create .agents/skills/<name>/SKILL.md",
      },
      {
        value: "list",
        label: "List project skills",
        hint: "catz skills list",
      },
    ],
  });

  if (p.isCancel(choice)) {
    p.cancel("Cancelled.");
    return 0;
  }

  if (choice === "init") {
    console.log("");
    return skillsInitCommand(projectDir);
  }

  if (choice === "list") {
    console.log("");
    return skillsListCommand(projectDir);
  }

  const skillName = await p.text({
    message: "Enter skill name:",
    placeholder: "code-review",
    validate(value) {
      if (!value || !SAFE_SKILL_NAME.test(value.trim())) {
        return "Use lowercase letters, numbers, hyphens, or underscores.";
      }
      return undefined;
    },
  });

  if (p.isCancel(skillName)) {
    p.cancel("Cancelled.");
    return 0;
  }

  console.log("");
  return skillsAddCommand(skillName.trim(), projectDir);
}

export async function runInteractiveHub(
  version: string,
  projectDir?: string,
): Promise<number> {
  let lastExitCode = 0;

  while (true) {
    const summary = await inspectWorkspaceSummary(projectDir);
    const { mood, subtitle } = getBannerMood(summary);

    console.log("");
    await printCatBanner({ version, mood, subtitle });
    console.log("");

    const menuOptions: Array<{ value: HubAction; label: string; hint?: string }> =
      summary.initialized
        ? [
            { value: "add", label: "Add a harness", hint: "catz harness add" },
            {
              value: "scaffold",
              label: "Create project folders",
              hint: "frontend/ + backend/ or custom",
            },
            {
              value: "skills",
              label: "Agent skills",
              hint: "catz skills (.agents/skills/)",
            },
            {
              value: "ai-engineering",
              label: "Add AI Engineering skill",
              hint: "catz skills add ai-engineering",
            },
            {
              value: "list",
              label: "List installed harnesses",
              hint: "catz harness list",
            },
            {
              value: "remove",
              label: "Remove a harness",
              hint: "catz harness remove",
            },
            {
              value: "doctor",
              label: "Run diagnostics",
              hint: "catz harness doctor",
            },
            { value: "exit", label: "Exit" },
          ]
        : [
            {
              value: "init",
              label: "Initialize CATZ workspace",
              hint: "catz init",
            },
            {
              value: "scaffold",
              label: "Create project folders",
              hint: "frontend/ + backend/ or custom",
            },
            {
              value: "skills",
              label: "Agent skills",
              hint: "catz skills (.agents/skills/)",
            },
            {
              value: "ai-engineering",
              label: "Add AI Engineering skill",
              hint: "catz skills add ai-engineering",
            },
            {
              value: "doctor",
              label: "Run diagnostics",
              hint: "catz harness doctor",
            },
            { value: "exit", label: "Exit" },
          ];

    const action = await p.select<HubAction>({
      message: "What would you like to do?",
      options: menuOptions,
    });

    if (p.isCancel(action) || action === "exit") {
      console.log("");
      console.log(renderCatBanner({ version, mood: "bye" }));
      return lastExitCode;
    }

    console.log("");

    if (action === "init") {
      lastExitCode = await initCommand(projectDir);
      if (lastExitCode === 0) {
        const installNow = await p.confirm({
          message: "Would you like to install a harness now?",
          initialValue: true,
        });
        if (!p.isCancel(installNow) && installNow) {
          lastExitCode = await promptAddHarness(projectDir);
        }
      }
    } else if (action === "scaffold") {
      lastExitCode = await promptScaffoldFolders(projectDir);
    } else if (action === "skills") {
      lastExitCode = await promptSkillsMenu(projectDir);
    } else if (action === "ai-engineering") {
      lastExitCode = await skillsAddCommand("ai-engineering", projectDir);
    } else if (action === "add") {
      lastExitCode = await promptAddHarness(projectDir);
    } else if (action === "list") {
      lastExitCode = await listCommand(projectDir);
    } else if (action === "remove") {
      lastExitCode = await promptRemoveHarness(undefined, { projectDir });
    } else if (action === "doctor") {
      lastExitCode = await doctorCommand(projectDir);
    }

    await pauseForEnter();
  }
}
