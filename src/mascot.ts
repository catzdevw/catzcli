import process from "node:process";

export type CatMood = "happy" | "working" | "alert" | "bye";

export interface CatBannerOptions {
  version: string;
  mood?: CatMood;
  subtitle?: string;
}

const DEFAULT_SUBTITLES: Record<CatMood, string> = {
  happy: "Ready to manage your engineering harnesses.",
  working: "Checking your workspace...",
  alert: "Something needs your attention.",
  bye: "See you next time!",
};

const colors: Record<string, string> = {
  p: "255;115;202",
  v: "180;145;255",
  c: "91;231;246",
  w: "239;240;255",
  d: "31;27;59",
  g: "94;235;182",
  a: "255;195;99",
  border: "90;86;122",
};

function paint(key: string, text: string): string {
  return "\x1b[38;2;" + colors[key] + "m" + text + "\x1b[0m";
}

// Two vertical pixels per terminal cell.
function pixels(top: string, bottom: string): string {
  return [...top]
    .map((t, i) => {
      const b = bottom.charAt(i);
      if (t === ".") return b === "." ? " " : paint(b, "▄");
      if (b === ".") return paint(t, "▀");
      return "\x1b[38;2;" + colors[t] + ";48;2;" + colors[b] + "m▀\x1b[0m";
    })
    .join("");
}

function mascot(mood: CatMood, frame: number): string[] {
  const eye = mood === "alert" ? "a" : "c";
  const closed = mood === "bye" || frame < 2 || frame === 4;
  const looking = mood === "working";
  const eyes = looking
    ? "vvddddccddddddccddvv"
    : "vvddd" + eye.repeat(2) + "dddddd" + eye.repeat(2) + "dddvv";
  const rows = [
    "..pp............pp..",
    "..pvp..........pvp..",
    "..vppvvvvvvvvvvppv..",
    ".vvvvvvvvvvvvvvvvvv.",
    ".vvddddddddddddddvv.",
    closed ? "vvddddddddddddddddvv" : eyes,
    eyes,
    "vvvppdddpddpdddppvvv",
    ".vvddddddppddddddvv.",
    "..vvvvvvvvvvvvvvvv..",
    "...ccwwcc..ccwwcc...",
    "...vccccv..vccccv...",
  ];
  if (frame === 0)
    rows.splice(0, 2, "....................", "..ppp..........ppp..");
  return [0, 2, 4, 6, 8, 10].map((i) => pixels(rows[i]!, rows[i + 1]!));
}

const READY = /^Workspace ready \((.+)\)\.$/;

// The six animated rows must fit without wrapping or scrolling mid-frame.
function supportsPixels(): boolean {
  const { isTTY, columns, rows } = process.stdout;
  return (
    !!isTTY &&
    !("NO_COLOR" in process.env) &&
    process.env.TERM !== "dumb" &&
    rows >= 8 &&
    columns >= 40
  );
}

function renderFrame(options: CatBannerOptions, frame = 6): string {
  const mood = options.mood ?? "happy";
  const status = options.subtitle ?? DEFAULT_SUBTITLES[mood];
  if (!supportsPixels()) {
    const faces = {
      happy: "( ^.^ )",
      working: "( o.o )",
      alert: "( >.< )",
      bye: "( -.- ) zzZ",
    };
    return [
      "  /\\_/\\    CATZ Harness CLI v" + options.version,
      " " + faces[mood] + "   " + status,
      " />   <\\",
    ].join("\n");
  }
  const logo = [
    "█▀▀▀  ▄▀▀▄  ▀▀█▀▀  ▀▀▀█",
    "█     █▄▄█    █     ▄▀ ",
    "▀▄▄▄  █  █    █    █▄▄▄",
  ].map((line, i) => paint(frame === i + 1 ? "w" : ["c", "v", "p"][i]!, line));
  const tone = mood === "alert" ? "a" : mood === "happy" ? "g" : "c";
  const ready = READY.exec(status);
  const width = process.stdout.columns;
  // Leave a free column at the right edge to avoid terminal auto-wrap.
  const available = width - 26 - 1;
  const compact = available < 23;
  const showVersion = options.version.length + 1 <= available;
  const message =
    paint(tone, "● ") +
    (ready ? "Workspace ready" + paint("v", " · ") + ready[1] : status);
  const below =
    2 + status.replace(READY, "Workspace ready · $1").length > available;
  const lines = [
    ...(compact ? [paint("c", "CATZ"), paint("v", "Harness CLI"), ""] : logo),
    (!compact && available >= 14 + options.version.length
      ? "Harness CLI  "
      : "") + (showVersion ? paint("v", "v" + options.version) : ""),
    "",
    below ? "" : message,
  ];
  const spark = [" ", "·", "+", "✦", "·", "+", "✦"][frame] ?? " ";
  const banner = mascot(mood, frame)
    .map(
      (row, i) =>
        "  " + row + (i === 0 ? paint("c", spark) : " ") + "   " + lines[i],
    )
    .join("\n");
  // Only the settled frame includes extra lines. The animation always
  // redraws six rows, even when the status wraps in a narrow pane.
  if (frame !== 6) return banner;
  return (
    banner +
    (showVersion ? "" : "\n  v" + options.version) +
    (below ? "\n  " + message : "")
  );
}

export function renderCatBanner(options: CatBannerOptions): string {
  return renderFrame(options);
}

let shown = false;
export async function printCatBanner(options: CatBannerOptions): Promise<void> {
  const out = process.stdout;
  const animate =
    !shown &&
    supportsPixels() &&
    options.mood === "happy" &&
    !process.env.CI &&
    !process.env.CATZ_NO_MOTION;
  shown = true;
  if (animate) {
    const { columns, rows } = out;
    for (const [frame, ms] of [75, 55, 70, 80, 55, 65].entries()) {
      out.write(renderFrame(options, frame));
      await new Promise<void>((resolve) => setTimeout(resolve, ms));
      if (out.columns !== columns || out.rows !== rows || !supportsPixels()) {
        out.write("\n");
        break;
      }
      out.write("\r\x1b[5A");
    }
  }
  console.log(renderCatBanner(options));
  if (supportsPixels()) {
    console.log(
      "  " + paint("border", "─".repeat(Math.min(out.columns - 5, 68))),
    );
  }
}
