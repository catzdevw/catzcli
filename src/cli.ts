#!/usr/bin/env node

import process from "node:process";
import { addCommand } from "./commands/add.js";
import { initCommand } from "./commands/init.js";
import { listCommand } from "./commands/list.js";
import { doctorCommand } from "./commands/doctor.js";
import { removeCommand } from "./commands/remove.js";
import { scaffoldCommand } from "./commands/scaffold.js";
import {
  isInteractiveSession,
  promptAddHarness,
  promptRemoveHarness,
  runInteractiveHub,
} from "./interactive.js";

const VERSION = "0.1.2";

const HELP = `CATZ Harness CLI v${VERSION}

Usage:
  catz <command>

Commands:
  init
  scaffold [folders...]
  harness add <name>
  harness list
  harness remove <name>
  harness doctor

Options:
  --help
  --version
  --yes, -y
  --no-interactive`;

function printHelp(): void {
  console.log(HELP);
}

function printVersion(): void {
  console.log(`CATZ Harness CLI v${VERSION}`);
}

async function main(rawArgs: string[]): Promise<void> {
  const interactive = isInteractiveSession(rawArgs);
  const yes = rawArgs.includes("--yes") || rawArgs.includes("-y");
  const args = rawArgs.filter(
    (arg) => arg !== "--no-interactive" && arg !== "--yes" && arg !== "-y",
  );

  if (args.includes("--version") || args.includes("-V")) {
    printVersion();
    return;
  }

  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    return;
  }

  if (args.length === 0) {
    if (interactive) {
      process.exitCode = await runInteractiveHub(VERSION);
      return;
    }
    printHelp();
    return;
  }

  const command = args[0];

  if (command === "init" && args.length === 1) {
    process.exitCode = await initCommand();
    return;
  }

  if (command === "scaffold") {
    process.exitCode = await scaffoldCommand(args.slice(1));
    return;
  }

  if (command === "harness" && args[1] === "add" && args.length === 2 && interactive) {
    process.exitCode = await promptAddHarness();
    return;
  }

  if (command === "harness" && args[1] === "add" && args.length === 3) {
    process.exitCode = await addCommand(args[2]);
    return;
  }

  if (command === "harness" && args[1] === "list" && args.length === 2) {
    process.exitCode = await listCommand();
    return;
  }

  if (command === "harness" && args[1] === "remove" && args.length === 2 && interactive) {
    process.exitCode = await promptRemoveHarness(undefined, { yes });
    return;
  }

  if (command === "harness" && args[1] === "remove" && args.length === 3) {
    if (interactive && !yes) {
      process.exitCode = await promptRemoveHarness(args[2], { yes });
      return;
    }
    process.exitCode = await removeCommand(args[2]);
    return;
  }

  if (command === "harness" && args[1] === "doctor" && args.length === 2) {
    process.exitCode = await doctorCommand();
    return;
  }

  console.error(`Unknown or unavailable command in v0.1 Milestone 6: ${command}`);
  console.error("Run 'catz --help' to see the planned command surface.");
  process.exitCode = 1;
}

main(process.argv.slice(2)).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`CATZ command failed: ${message}`);
  process.exitCode = 1;
});
