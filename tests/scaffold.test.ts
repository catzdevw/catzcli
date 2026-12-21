import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import {
  access,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);
const cliPath = path.join(repoRoot, "dist", "cli.js");

function run(cwd: string, ...args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd,
    encoding: "utf8",
  });
}

test("catz scaffold creates default frontend and backend folders", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-scaffold-"));

  try {
    const result = run(projectDir, "scaffold");

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /✓ Created frontend\//);
    assert.match(result.stdout, /✓ Created backend\//);
    assert.match(result.stdout, /Project folders ready\./);

    await access(path.join(projectDir, "frontend"));
    await access(path.join(projectDir, "backend"));
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz scaffold creates custom folders when specified", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-scaffold-"));

  try {
    const result = run(projectDir, "scaffold", "web", "api", "shared");

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /✓ Created web\//);
    assert.match(result.stdout, /✓ Created api\//);
    assert.match(result.stdout, /✓ Created shared\//);

    await access(path.join(projectDir, "web"));
    await access(path.join(projectDir, "api"));
    await access(path.join(projectDir, "shared"));
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz scaffold is idempotent and preserves existing files", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-scaffold-"));

  try {
    const first = run(projectDir, "scaffold");
    assert.equal(first.status, 0, first.stderr);

    const sentinelPath = path.join(projectDir, "frontend", "keep.txt");
    await writeFile(sentinelPath, "keep\n", "utf8");

    const second = run(projectDir, "scaffold");
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /• frontend\/ already exists/);
    assert.match(second.stdout, /• backend\/ already exists/);
    assert.equal(await readFile(sentinelPath, "utf8"), "keep\n");
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz scaffold rejects unsafe folder names and symlinked targets", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-scaffold-"));
  const victimDir = await mkdtemp(path.join(os.tmpdir(), "catz-victim-"));

  try {
    const badName = run(projectDir, "scaffold", "../escape");
    assert.equal(badName.status, 1);
    assert.match(badName.stdout, /✗ Invalid folder name: \.\.\/escape/);

    await symlink(
      path.resolve(victimDir),
      path.join(projectDir, "frontend"),
      process.platform === "win32" ? "junction" : "dir",
    );

    const symlinkResult = run(projectDir, "scaffold");
    assert.equal(symlinkResult.status, 1);
    assert.match(symlinkResult.stdout, /✗ Unsafe target path detected\./);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
    await rm(victimDir, { recursive: true, force: true });
  }
});
