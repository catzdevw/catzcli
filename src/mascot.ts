import process from "node:process";

export type CatMood = "happy" | "working" | "alert" | "bye";

export interface CatBannerOptions {
  version: string;
  mood?: CatMood;
  subtitle?: string;
}

const FACES: Record<CatMood, string> = {
  happy: "( ^.^ )",
  working: "( o.o )",
  alert: "( >.< )",
  bye: "( -.- ) zzZ",
};

const DEFAULT_SUBTITLES: Record<CatMood, string> = {
  happy: "Ready to manage your engineering harnesses.",
  working: "Checking your workspace...",
  alert: "Something needs your attention.",
  bye: "See you next time!",
};

function supportsColor(): boolean {
  return Boolean(process.stdout.isTTY) && !("NO_COLOR" in process.env);
}

function colorize(text: string, code: string): string {
  return supportsColor() ? `\u001b[${code}m${text}\u001b[0m` : text;
}

export function renderCatBanner(options: CatBannerOptions): string {
  const mood = options.mood ?? "happy";
  const subtitle = options.subtitle ?? DEFAULT_SUBTITLES[mood];
  const face = FACES[mood];

  const ears = colorize("  /\\_/\\  ", "35");
  const head = colorize(` ${face} `, mood === "alert" ? "33" : "36");
  const paws = colorize(" />   <\\ ", "35");

  const title = colorize(`CATZ Harness CLI`, "1;37") + colorize(` v${options.version}`, "35");
  const line = colorize(subtitle, "90");

  return [
    `${ears}  ${title}`,
    `${head}  ${line}`,
    `${paws}`,
  ].join("\n");
}
