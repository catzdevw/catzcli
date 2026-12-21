import path from "node:path";
import process from "node:process";
import { assertSafeCatzPath, UnsafeCatzPathError } from "../core/security.js";
import { ensureDirectory } from "../utils/filesystem.js";

export const DEFAULT_SCAFFOLD_FOLDERS = ["frontend", "backend"] as const;
export const SAFE_FOLDER_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

export async function scaffoldCommand(
  folders: string[] = [...DEFAULT_SCAFFOLD_FOLDERS],
  projectDir: string = process.cwd(),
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

  try {
    for (const folder of targets) {
      const targetPath = path.join(projectDir, folder);
      await assertSafeCatzPath(projectDir, targetPath, "directory");
      const created = await ensureDirectory(targetPath);
      await assertSafeCatzPath(projectDir, targetPath, "directory");

      if (created) {
        console.log(`✓ Created ${folder}/`);
      } else {
        console.log(`• ${folder}/ already exists`);
      }
    }

    console.log("\nProject folders ready.");
    return 0;
  } catch (error) {
    if (error instanceof UnsafeCatzPathError) {
      console.log("✗ Unsafe target path detected.");
      console.log("CATZ refused to create folders outside the project boundary.");
      return 1;
    }

    throw error;
  }
}
