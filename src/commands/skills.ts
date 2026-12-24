import { readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { assertSafeCatzPath, UnsafeCatzPathError } from "../core/security.js";
import {
  ensureDirectory,
  pathExists,
  writeTextFileIfMissing,
} from "../utils/filesystem.js";

export const SAFE_SKILL_NAME = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export function buildAiEngineeringSkillTemplate(): string {
  return `---
name: ai-engineering
description: Design, build, evaluate, and harden AI-powered features, LLM workflows, RAG pipelines, and agentic systems.
---

# AI Engineering

## When to Use

- Designing or implementing LLM integrations, structured outputs, or tool-calling workflows.
- Building retrieval-augmented generation (RAG) pipelines, embeddings, or semantic search.
- Creating evaluation datasets, regression evals, guardrails, or prompt/context optimizations.
- Hardening AI features for latency, cost, reliability, and security.

## Instructions

1. **Define the contract and evals first**: Establish clear input/output schemas, success metrics (accuracy, latency, cost, safety), and a baseline evaluation set before iterating on prompts or models.
2. **Engineer context intentionally**: Keep system instructions concise and unambiguous, supply only relevant context, and enforce structured outputs (e.g., JSON Schema) at system boundaries.
3. **Ground retrieval pipelines**: Use appropriate chunking, metadata filtering, and hybrid search for RAG; require source citations or grounding checks when factual accuracy matters.
4. **Build safe, bounded tools and agents**: Give tools narrow responsibilities, strict parameter validation, explicit timeouts, bounded retry/step limits, and confirmation gates for state-changing actions.
5. **Measure and observe**: Log model versions, prompt versions, token usage, latency, and failure categories (without exposing secrets or PII), and run automated evals on every prompt or model change.
6. **Optimize reliability and cost**: Handle rate limits and transient failures gracefully, cache deterministic steps, and route simpler tasks to faster/smaller models where evals confirm quality.

## Constraints

- Never hardcode API keys, credentials, or sensitive user data in prompts, code, or logs.
- Never pass unvalidated model output directly into shell commands, SQL queries, file paths, or authorization checks.
- Avoid unbounded agent loops, missing timeouts, or shipping prompt/model changes without evaluation.
`;
}

const BUILTIN_SKILL_TEMPLATES: Record<string, () => string> = {
  "ai-engineering": buildAiEngineeringSkillTemplate,
};

export function getSkillTemplate(skillName = "skill-name"): string {
  const builtinBuilder = BUILTIN_SKILL_TEMPLATES[skillName];
  return builtinBuilder ? builtinBuilder() : buildSkillTemplate(skillName);
}

export function buildSkillTemplate(skillName = "skill-name"): string {
  return `---
name: ${skillName}
description: Describe what this agent skill does and when an agent should use it.
---

# ${skillName}

## When to Use

- Describe the triggers, tasks, or file types where this skill applies.

## Instructions

1. Step-by-step guidance for the agent.
2. Key conventions, checks, or tools to use.

## Constraints

- List boundaries, edge cases, or things the agent should avoid.
`;
}

async function ensureSkillsRoot(projectDir: string): Promise<{
  agentsDirCreated: boolean;
  skillsDirCreated: boolean;
  agentsDir: string;
  skillsDir: string;
}> {
  const resolvedRoot = path.resolve(projectDir);
  const agentsDir = path.join(resolvedRoot, ".agents");
  const skillsDir = path.join(agentsDir, "skills");

  await assertSafeCatzPath(resolvedRoot, agentsDir, "directory");
  const agentsDirCreated = await ensureDirectory(agentsDir);
  await assertSafeCatzPath(resolvedRoot, agentsDir, "directory");

  await assertSafeCatzPath(resolvedRoot, skillsDir, "directory");
  const skillsDirCreated = await ensureDirectory(skillsDir);
  await assertSafeCatzPath(resolvedRoot, skillsDir, "directory");

  return { agentsDirCreated, skillsDirCreated, agentsDir, skillsDir };
}

export async function skillsInitCommand(
  projectDir: string = process.cwd(),
): Promise<number> {
  const resolvedRoot = path.resolve(projectDir);

  try {
    const { agentsDirCreated, skillsDirCreated, skillsDir } =
      await ensureSkillsRoot(resolvedRoot);

    const templatePath = path.join(skillsDir, "SKILL.md");
    await assertSafeCatzPath(resolvedRoot, templatePath, "file");
    const templateCreated = await writeTextFileIfMissing(
      templatePath,
      buildSkillTemplate(),
    );
    await assertSafeCatzPath(resolvedRoot, templatePath, "file");

    console.log("CATZ Agent Skills\n");
    console.log(
      agentsDirCreated ? "✓ Created .agents/" : "• .agents/ already exists",
    );
    console.log(
      skillsDirCreated
        ? "✓ Created .agents/skills/"
        : "• .agents/skills/ already exists",
    );
    console.log(
      templateCreated
        ? "✓ Created .agents/skills/SKILL.md"
        : "• .agents/skills/SKILL.md already exists",
    );
    console.log("\nAgent skills folder ready.");
    return 0;
  } catch (error) {
    if (error instanceof UnsafeCatzPathError) {
      console.log("CATZ Agent Skills\n");
      console.log("✗ Unsafe target path detected.");
      console.log("CATZ refused to create or modify files outside the project boundary.");
      return 1;
    }

    throw error;
  }
}

export async function skillsAddCommand(
  name: string,
  projectDir: string = process.cwd(),
): Promise<number> {
  const normalizedName = name.trim();
  if (!SAFE_SKILL_NAME.test(normalizedName)) {
    console.log("CATZ Agent Skills\n");
    console.log(`✗ Invalid skill name: ${name}`);
    console.log(
      "Use lowercase letters, numbers, hyphens, or underscores (e.g. code-review).",
    );
    return 1;
  }

  const resolvedRoot = path.resolve(projectDir);

  try {
    const { skillsDir } = await ensureSkillsRoot(resolvedRoot);
    const skillDir = path.join(skillsDir, normalizedName);
    const skillFile = path.join(skillDir, "SKILL.md");

    await assertSafeCatzPath(resolvedRoot, skillDir, "directory");
    const dirCreated = await ensureDirectory(skillDir);
    await assertSafeCatzPath(resolvedRoot, skillDir, "directory");

    await assertSafeCatzPath(resolvedRoot, skillFile, "file");
    const fileCreated = await writeTextFileIfMissing(
      skillFile,
      getSkillTemplate(normalizedName),
    );
    await assertSafeCatzPath(resolvedRoot, skillFile, "file");

    console.log("CATZ Agent Skills\n");
    console.log(
      dirCreated
        ? `✓ Created .agents/skills/${normalizedName}/`
        : `• .agents/skills/${normalizedName}/ already exists`,
    );
    console.log(
      fileCreated
        ? `✓ Created .agents/skills/${normalizedName}/SKILL.md`
        : `• .agents/skills/${normalizedName}/SKILL.md already exists`,
    );
    return 0;
  } catch (error) {
    if (error instanceof UnsafeCatzPathError) {
      console.log("CATZ Agent Skills\n");
      console.log("✗ Unsafe target path detected.");
      console.log("CATZ refused to create or modify files outside the project boundary.");
      return 1;
    }

    throw error;
  }
}

export async function skillsListCommand(
  projectDir: string = process.cwd(),
): Promise<number> {
  const resolvedRoot = path.resolve(projectDir);
  const skillsDir = path.join(resolvedRoot, ".agents", "skills");

  try {
    await assertSafeCatzPath(resolvedRoot, skillsDir, "directory");

    if (!(await pathExists(skillsDir))) {
      console.log("CATZ Agent Skills\n");
      console.log("No .agents/skills/ folder found. Run 'catz skills init' to create one.");
      return 0;
    }

    const entries = await readdir(skillsDir, { withFileTypes: true });
    const skillNames: string[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }

      const skillFile = path.join(skillsDir, entry.name, "SKILL.md");
      if (await pathExists(skillFile)) {
        skillNames.push(entry.name);
      }
    }

    skillNames.sort((a, b) => a.localeCompare(b));

    console.log("CATZ Agent Skills\n");
    if (skillNames.length === 0) {
      console.log("No named skills found in .agents/skills/.");
      console.log("Run 'catz skills add <name>' to create one.");
      return 0;
    }

    for (const skillName of skillNames) {
      console.log(`• ${skillName} (.agents/skills/${skillName}/SKILL.md)`);
    }
    return 0;
  } catch (error) {
    if (error instanceof UnsafeCatzPathError) {
      console.log("CATZ Agent Skills\n");
      console.log("✗ Unsafe target path detected.");
      console.log("CATZ refused to read files outside the project boundary.");
      return 1;
    }

    throw error;
  }
}
