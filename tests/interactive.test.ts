import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { isInteractiveSession } from "../src/interactive.js";
import { renderCatBanner } from "../src/mascot.js";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);
const cliPath = path.join(repoRoot, "dist", "cli.js");

test("renderCatBanner renders the cat mascot with version and mood", () => {
  const happy = renderCatBanner({ version: "0.1.5", mood: "happy" });
  assert.match(happy, /\/\\_\/\\/);
  assert.match(happy, /\( \^\.\^ \)/);
  assert.match(happy, /CATZ Harness CLI v0\.1\.5/);

  const alert = renderCatBanner({
    version: "0.1.5",
    mood: "alert",
    subtitle: "Check failed",
  });
  assert.match(alert, /\( >\.< \)/);
  assert.match(alert, /Check failed/);
});

test("isInteractiveSession returns false in non-TTY or with --no-interactive", () => {
  assert.equal(isInteractiveSession(["--no-interactive"]), false);
  assert.equal(isInteractiveSession([]), false);
});

test("cli with no args in non-TTY prints help and exits 0", () => {
  const result = spawnSync(process.execPath, [cliPath, "--no-interactive"], {
    encoding: "utf8",
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /CATZ Harness CLI v0\.1\.5/);
  assert.match(result.stdout, /Usage:\n  catz <command>/);
});
