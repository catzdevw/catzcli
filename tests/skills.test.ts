import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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

test("catz skills init creates .agents/skills/ and blank SKILL.md template", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-skills-"));

  try {
    const result = run(projectDir, "skills", "init");

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /✓ Created \.agents\//);
    assert.match(result.stdout, /✓ Created \.agents\/skills\//);
    assert.match(result.stdout, /✓ Created \.agents\/skills\/SKILL\.md/);

    const templatePath = path.join(projectDir, ".agents", "skills", "SKILL.md");
    await access(templatePath);
    const content = await readFile(templatePath, "utf8");
    assert.match(content, /^---\r?\nname: skill-name\r?\n/);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz skills init is idempotent and preserves existing SKILL.md", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-skills-"));

  try {
    const first = run(projectDir, "skills", "init");
    assert.equal(first.status, 0, first.stderr);

    const templatePath = path.join(projectDir, ".agents", "skills", "SKILL.md");
    await writeFile(templatePath, "# custom template\n", "utf8");

    const second = run(projectDir, "skills", "init");
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /• \.agents\/skills\/SKILL\.md already exists/);
    assert.equal(await readFile(templatePath, "utf8"), "# custom template\n");
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz skills add creates a named skill folder and is idempotent", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-skills-"));

  try {
    const first = run(projectDir, "skills", "add", "code-review");
    assert.equal(first.status, 0, first.stderr);
    assert.match(
      first.stdout,
      /✓ Created \.agents\/skills\/code-review\/SKILL\.md/,
    );

    const skillFile = path.join(
      projectDir,
      ".agents",
      "skills",
      "code-review",
      "SKILL.md",
    );
    const content = await readFile(skillFile, "utf8");
    assert.match(content, /^---\r?\nname: code-review\r?\n/);

    await writeFile(skillFile, "# modified\n", "utf8");
    const second = run(projectDir, "skills", "add", "code-review");
    assert.equal(second.status, 0, second.stderr);
    assert.match(
      second.stdout,
      /• \.agents\/skills\/code-review\/SKILL\.md already exists/,
    );
    assert.equal(await readFile(skillFile, "utf8"), "# modified\n");
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz skills add rejects unsafe skill names", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-skills-"));

  try {
    const result = run(projectDir, "skills", "add", "../escape");
    assert.equal(result.status, 1);
    assert.match(result.stdout, /✗ Invalid skill name: \.\.\/escape/);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz skills list handles empty workspace and lists skills alphabetically", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-skills-"));

  try {
    const empty = run(projectDir, "skills", "list");
    assert.equal(empty.status, 0, empty.stderr);
    assert.match(empty.stdout, /No \.agents\/skills\/ folder found/);

    assert.equal(run(projectDir, "skills", "add", "testing").status, 0);
    assert.equal(run(projectDir, "skills", "add", "code-review").status, 0);

    const listed = run(projectDir, "skills", "list");
    assert.equal(listed.status, 0, listed.stderr);
    const codeReviewIdx = listed.stdout.indexOf("code-review");
    const testingIdx = listed.stdout.indexOf("testing");
    assert.ok(codeReviewIdx !== -1 && testingIdx !== -1);
    assert.ok(codeReviewIdx < testingIdx);
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});

test("catz skills add ai-engineering creates AI Engineering skill template and is idempotent", async () => {
  const projectDir = await mkdtemp(path.join(os.tmpdir(), "catz-skills-"));

  try {
    const first = run(projectDir, "skills", "add", "ai-engineering");
    assert.equal(first.status, 0, first.stderr);
    assert.match(
      first.stdout,
      /✓ Created \.agents\/skills\/ai-engineering\/SKILL\.md/,
    );

    const skillFile = path.join(
      projectDir,
      ".agents",
      "skills",
      "ai-engineering",
      "SKILL.md",
    );
    const content = await readFile(skillFile, "utf8");
    assert.match(content, /^---\r?\nname: ai-engineering\r?\n/);
    assert.match(content, /# AI Engineering/);
    assert.match(content, /## When to Use/);
    assert.match(content, /## Instructions/);
    assert.match(content, /## Constraints/);

    await writeFile(skillFile, "# custom ai engineering\n", "utf8");
    const second = run(projectDir, "skills", "add", "ai-engineering");
    assert.equal(second.status, 0, second.stderr);
    assert.match(
      second.stdout,
      /• \.agents\/skills\/ai-engineering\/SKILL\.md already exists/,
    );
    assert.equal(
      await readFile(skillFile, "utf8"),
      "# custom ai engineering\n",
    );
  } finally {
    await rm(projectDir, { recursive: true, force: true });
  }
});
