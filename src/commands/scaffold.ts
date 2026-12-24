import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { assertSafeCatzPath, UnsafeCatzPathError } from "../core/security.js";
import { ensureDirectory, pathExists } from "../utils/filesystem.js";

export const DEFAULT_SCAFFOLD_FOLDERS = ["frontend", "backend"] as const;
export const BACKEND_STANDARD_FOLDERS = [
  "backend",
  "backend/src",
  "backend/routes",
  "backend/controllers",
  "backend/tests",
] as const;
export const SAFE_FOLDER_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

export type FrontendTemplate = "empty" | "vite-react-ts";
export type BackendTemplate = "empty" | "standard";

export interface ScaffoldOptions {
  frontend?: FrontendTemplate;
  backend?: BackendTemplate;
  runCreateVite?: (projectDir: string) => number;
}

function createViteReactTsFrontend(projectDir: string): number {
  const npmArgs = [
    "create",
    "--yes",
    "vite@latest",
    "frontend",
    "--",
    "--template",
    "react-ts",
  ];

  let result;
  if (process.platform === "win32") {
    const npmCliJs = path.join(
      path.dirname(process.execPath),
      "node_modules",
      "npm",
      "bin",
      "npm-cli.js",
    );
    if (existsSync(npmCliJs)) {
      result = spawnSync(process.execPath, [npmCliJs, ...npmArgs], {
        cwd: projectDir,
        stdio: "inherit",
      });
    } else {
      result = spawnSync(
        process.env.ComSpec ?? "cmd.exe",
        ["/d", "/s", "/c", "npm", ...npmArgs],
        {
          cwd: projectDir,
          stdio: "inherit",
        },
      );
    }
  } else {
    result = spawnSync("npm", npmArgs, {
      cwd: projectDir,
      stdio: "inherit",
    });
  }

  if (result.error) {
    console.log(`✗ Failed to run npm create vite@latest: ${result.error.message}`);
    return 1;
  }

  return result.status ?? 1;
}

async function createNestedFolder(
  projectDir: string,
  relativeFolder: string,
): Promise<boolean> {
  const targetPath = path.join(projectDir, relativeFolder);
  await assertSafeCatzPath(projectDir, targetPath, "directory");
  const created = await ensureDirectory(targetPath);
  await assertSafeCatzPath(projectDir, targetPath, "directory");
  return created;
}

async function scaffoldWithTemplates(
  projectDir: string,
  options: ScaffoldOptions,
): Promise<number> {
  const { frontend, backend, runCreateVite = createViteReactTsFrontend } = options;

  console.log("CATZ Create Project Folders\n");

  if (frontend === "vite-react-ts") {
    const frontendPath = path.join(projectDir, "frontend");
    await assertSafeCatzPath(projectDir, frontendPath, "directory");

    if (await pathExists(path.join(frontendPath, "package.json"))) {
      console.log("• frontend/ already exists");
    } else if (
      (await pathExists(frontendPath)) &&
      (await readdir(frontendPath)).length > 0
    ) {
      console.log(
        "• frontend/ already exists and is not empty; skipping Vite setup",
      );
    } else {
      console.log("→ Creating frontend/ with Vite + React + TypeScript...");
      const status = runCreateVite(projectDir);
      if (status !== 0) {
        console.log(`✗ Vite setup exited with code ${status}.`);
        return status;
      }
      console.log("✓ Created frontend/ (Vite + React + TypeScript)");
    }
  } else if (frontend === "empty") {
    const created = await createNestedFolder(projectDir, "frontend");
    console.log(created ? "✓ Created frontend/" : "• frontend/ already exists");
  }

  if (backend === "standard") {
    for (const folder of BACKEND_STANDARD_FOLDERS) {
      const created = await createNestedFolder(projectDir, folder);
      console.log(created ? `✓ Created ${folder}/` : `• ${folder}/ already exists`);
    }
  } else if (backend === "empty") {
    const created = await createNestedFolder(projectDir, "backend");
    console.log(created ? "✓ Created backend/" : "• backend/ already exists");
  }

  console.log("\nProject folders ready.");
  return 0;
}

async function scaffoldPlainFolders(
  folders: string[],
  projectDir: string,
): Promise<number> {
  const targets =
    folders.length === 0 ? [...DEFAULT_SCAFFOLD_FOLDERS] : [...new Set(folders)];

  console.log("CATZ Scaffold\n");

  for (const folder of targets) {
    if (!SAFE_FOLDER_NAME.test(folder)) {
      console.log(`✗ Invalid folder name: ${folder}`);
      return 1;
    }
  }

  for (const folder of targets) {
    const created = await createNestedFolder(projectDir, folder);
    console.log(created ? `✓ Created ${folder}/` : `• ${folder}/ already exists`);
  }

  console.log("\nProject folders ready.");
  return 0;
}

export async function scaffoldCommand(
  folders: string[] = [...DEFAULT_SCAFFOLD_FOLDERS],
  projectDir: string = process.cwd(),
  options: ScaffoldOptions = {},
): Promise<number> {
  try {
    if (options.frontend || options.backend) {
      return await scaffoldWithTemplates(projectDir, options);
    }

    return await scaffoldPlainFolders(folders, projectDir);
  } catch (error) {
    if (error instanceof UnsafeCatzPathError) {
      console.log("✗ Unsafe target path detected.");
      console.log("CATZ refused to create folders outside the project boundary.");
      return 1;
    }

    throw error;
  }
}
