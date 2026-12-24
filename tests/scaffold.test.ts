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
import { scaffoldCommand } from "../src/commands/scaffold.js";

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

test("scaffoldCommand with backend standard creates standard backend folders", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-backend-"));

  try {
    const code = await scaffoldCommand(undefined, projectDir, {
      backend: "standard",
    });

    assert.equal(code, 0);
    await access(path.join(projectDir, "backend"));
    await access(path.join(projectDir, "backend", "src"));
    await access(path.join(projectDir, "backend", "routes"));
    await access(path.join(projectDir, "backend", "controllers"));
    await access(path.join(projectDir, "backend", "tests"));
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("scaffoldCommand with frontend vite-react-ts skips when frontend/package.json exists", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-frontend-"));

  try {
    const { mkdir } = await import("node:fs/promises");
    await mkdir(path.join(projectDir, "frontend"), { recursive: true });
    await writeFile(
      path.join(projectDir, "frontend", "package.json"),
      '{"name":"frontend"}\n',
      "utf8",
    );

    const code = await scaffoldCommand(undefined, projectDir, {
      frontend: "vite-react-ts",
      backend: "standard",
    });

    assert.equal(code, 0);
    await access(path.join(projectDir, "backend", "src"));
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("scaffoldCommand supports empty frontend and empty backend templates", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-empty-"));

  try {
    const code = await scaffoldCommand(undefined, projectDir, {
      frontend: "empty",
      backend: "empty",
    });

    assert.equal(code, 0);
    await access(path.join(projectDir, "frontend"));
    await access(path.join(projectDir, "backend"));
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("scaffoldCommand skips vite setup when frontend/ is non-empty without package.json", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-nonempty-"));

  try {
    const { mkdir } = await import("node:fs/promises");
    await mkdir(path.join(projectDir, "frontend"), { recursive: true });
    await writeFile(
      path.join(projectDir, "frontend", "notes.txt"),
      "existing\n",
      "utf8",
    );

    let called = false;
    const code = await scaffoldCommand(undefined, projectDir, {
      frontend: "vite-react-ts",
      runCreateVite: () => {
        called = true;
        return 0;
      },
    });

    assert.equal(code, 0);
    assert.equal(called, false);
    assert.equal(
      await readFile(path.join(projectDir, "frontend", "notes.txt"), "utf8"),
      "existing\n",
    );
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("scaffoldCommand returns non-zero exit code when Vite setup fails", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-vite-fail-"));

  try {
    const code = await scaffoldCommand(undefined, projectDir, {
      frontend: "vite-react-ts",
      runCreateVite: () => 2,
    });

    assert.equal(code, 2);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz scaffold CLI supports --backend standard and rejects invalid flags", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-cli-flags-"));

  try {
    const ok = run(projectDir, "scaffold", "--backend", "standard");
    assert.equal(ok.status, 0, ok.stderr);
    await access(path.join(projectDir, "backend", "src"));
    await access(path.join(projectDir, "backend", "routes"));

    const bad = run(projectDir, "scaffold", "--frontend", "unknown");
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /Invalid --frontend value: unknown/);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});
