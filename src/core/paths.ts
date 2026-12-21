import path from "node:path";
import process from "node:process";

export interface CatzPaths {
  projectDir: string;
  catzDir: string;
  harnessesDir: string;
  manifestFile: string;
}

export function getCatzPaths(projectDir: string = process.cwd()): CatzPaths {
  const catzDir = path.join(projectDir, ".catz");

  return {
    projectDir,
    catzDir,
    harnessesDir: path.join(catzDir, "harnesses"),
    manifestFile: path.join(catzDir, "catz.json"),
  };
}
