import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { stripVTControlCharacters } from "node:util";

// Isolate simulated TTY dimensions and environment from the test runner.
function banner(
  columns = 80,
  env: Record<string, string> = {},
  mood = "happy",
) {
  const moduleUrl = new URL("../src/mascot.js", import.meta.url);
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import {printCatBanner} from "${moduleUrl.href}";
    Object.assign(process.stdout, {isTTY:true,columns:${columns},rows:24});
    delete process.env.CI;
    delete process.env.NO_COLOR;
    delete process.env.CATZ_NO_MOTION;
    Object.assign(process.env, { TERM: "xterm", ...${JSON.stringify(env)} });
    const options = {version:"0.1.2",mood:${JSON.stringify(mood)},subtitle:"Workspace ready (0 harnesses installed)."};
    await printCatBanner(options);
    await printCatBanner(options);
  `,
    ],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test("pixel entrance redraws in place once and fits the minimum width", () => {
  const output = banner(68);
  assert.equal(output.split("\r\x1b[5A").length - 1, 6);
  const plain = stripVTControlCharacters(output);
  assert.match(plain, /Workspace ready · 0 harnesses installed/);
  assert.match(plain, /Harness CLI  v0\.1\.2/);
  assert.ok(plain.split(/[\r\n]/).every((line) => line.length < 68));
});

test("motion opt-out, CI, and alerts skip cursor movement", () => {
  for (const output of [
    banner(80, { CATZ_NO_MOTION: "1" }),
    banner(80, { CI: "true" }),
    banner(80, {}, "alert"),
  ]) {
    assert.ok(output.includes("▀"));
    assert.ok(!output.includes("\x1b[5A"));
  }
});

test("narrow and colorless terminals retain the plain cat", () => {
  for (const output of [banner(50), banner(80, { NO_COLOR: "1" })]) {
    assert.ok(!output.includes("\x1b"));
    assert.ok(output.includes("( ^.^ )"));
  }
});
