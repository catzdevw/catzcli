<p align="center"><img src="https://raw.githubusercontent.com/catzdevw/catzcli/main/assets/catz-menu.gif" width="820" alt="CATZ CLI walkthrough using the arrow keys and Enter to list project skills and run workspace diagnostics"></p>

# Install CATZ Harness CLI

CATZ helps you set up a project, create agent skills, and manage reusable engineering instructions called harnesses. Install the CLI once, then initialize each project where you want to use it.

### 1. Check Node.js and npm

Open PowerShell on Windows or Terminal on macOS or Linux. Run both commands.

```sh
node --version
npm --version
```

CATZ requires **Node.js 20 or newer**. If either command is missing or Node.js is too old, [install Node.js LTS](https://nodejs.org/en/download), reopen your terminal, and check again.

### 2. Install the CLI

```sh
npm install --global catz-harness@latest
catz --version
```

The npm package is `catz-harness`. The command you type is `catz`. You should see `CATZ Harness CLI` followed by the installed version.

### 3. Open a project

If you already have a project, open a terminal in its root folder. To try CATZ in a new folder, run these commands instead.

```sh
mkdir catz-demo
cd catz-demo
```

### 4. Initialize and check the workspace

```sh
catz init
catz harness doctor
```

CATZ creates `.catz/catz.json` to track installed harnesses and `.catz/harnesses/` to store their files. On a fresh workspace, doctor reports **No harnesses installed** followed by **Everything looks healthy.**

### 5. Launch the animated menu

```sh
catz
```

Use **↑** and **↓** to move, **Enter** to choose an action, and **Exit** to return to your shell. The next time you open this project, just run `catz`.

## Try CATZ without a global install

In your project folder, run the following commands. If npm asks to download the package, confirm to continue.

```sh
npx catz-harness@latest init
npx catz-harness@latest
```

For any command below, you can replace `catz` with `npx catz-harness@latest`.

## Add your first agent skill

Choose **Add AI Engineering skill** in the menu or run these commands from the project root.

```sh
catz skills init
catz skills add ai-engineering
catz skills list
```

Open `.agents/skills/ai-engineering/SKILL.md` to adapt the instructions to your project. To start a custom skill, run `catz skills add code-review` and edit `.agents/skills/code-review/SKILL.md`.

## Try a harness

The built-in `presentation` example lets you try installing and checking a harness. It contains sample files and does not generate PowerPoint slides.

```sh
catz harness add presentation
catz harness list
catz harness doctor
```

To remove the example, run `catz harness remove presentation`. This deletes its installed folder and removes its entry from the workspace manifest. Save any edits you want to keep first.

## Create project folders

Choose one command based on the layout you want.

| Layout | Command |
| --- | --- |
| Empty frontend and backend folders | `catz scaffold` |
| Custom folders | `catz scaffold web api docs` |
| Vite, React, TypeScript, and a standard backend structure | `catz scaffold --frontend vite-react-ts --backend standard` |

The Vite option downloads a project generator and may require a newer Node.js version. For an interactive setup, choose **Create project folders** in the menu.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| Your shell cannot find `catz` | Reopen the terminal and run `catz --version`. If it still fails, try `npx catz-harness@latest --version`. |
| The menu shows an uninitialized workspace | Check that you are in the project root, then run `catz init`. |
| The cat appears as plain text | Use a color terminal at least 40 columns wide and 8 rows tall. For v0.1.4, allow 80 columns and 24 rows. Check whether `NO_COLOR` is set or `TERM` is set to `dumb`. |
| You want the pixel cat without animation | Set `CATZ_NO_MOTION=1` in your environment. In PowerShell, run `$env:CATZ_NO_MOTION = "1"` before launching CATZ. |
| You see help instead of the menu | Run `catz` in an interactive terminal. CI, redirected streams, and `--no-interactive` disable prompts. |

Run `catz --help` for all commands. In scripts, pass explicit names and use `--no-interactive`. Harness removal can proceed without a confirmation prompt in this mode.

## Update or uninstall

To update, repeat `npm install --global catz-harness@latest` and check `catz --version`. To uninstall, run `npm uninstall --global catz-harness`. Your project files stay in place.

## Contribute

```sh
git clone https://github.com/catzdevw/catzcli.git
cd catzcli
npm ci
npm test
node dist/cli.js --help
```

[Source code](https://github.com/catzdevw/catzcli) · [Report an issue](https://github.com/catzdevw/catzcli/issues) · [npm package](https://www.npmjs.com/package/catz-harness) · [MIT license](https://github.com/catzdevw/catzcli/blob/main/LICENSE)
