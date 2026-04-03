# Smart Tab Organizer

Smart Tab Organizer is a Chrome/Edge extension that groups tabs by domain (eTLD+1), keeps grouping logic deterministic, and lays the foundation for persistent naming and smart cleanup workflows.

## Tech Stack

- WXT (Manifest V3 extension framework)
- TypeScript (strict mode)
- React 19 + Tailwind CSS v4
- Zustand, Dexie, Zod
- Vitest + Playwright
- pnpm

## Prerequisites

- Node.js 20 or newer
- pnpm 10 or newer
- Google Chrome or Microsoft Edge

## Setup

### Windows Setup (PowerShell)

1. Clone the repository and move into the project folder.
2. Enable Corepack and pnpm:

```powershell
corepack enable
corepack prepare pnpm@latest --activate
```

3. Install dependencies:

```powershell
pnpm install
```

If pnpm is not recognized in PowerShell, add your npm global bin path and reopen the terminal:

```powershell
$env:Path += ";$env:APPDATA\npm"
```

### macOS Setup (zsh/bash)

1. Clone the repository and move into the project folder.
2. Enable Corepack and pnpm:

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

3. Install dependencies:

```bash
pnpm install
```

If pnpm is still not available, restart the terminal and run:

```bash
pnpm --version
```

## Run Commands

Use these commands from the project root.

| Purpose | Command |
| --- | --- |
| Start dev mode (hot reload) | `pnpm dev` |
| Build for Chrome | `pnpm build` |
| Build for Edge | `pnpm build:edge` |
| Create Chrome zip | `pnpm zip` |
| Create Edge zip | `pnpm zip:edge` |
| Run unit tests | `pnpm test --run` |
| Run E2E tests | `pnpm test:e2e` |

## Local Development Flow

1. Start dev mode:

```bash
pnpm dev
```

2. Load the unpacked extension in your browser.

### Load in Chrome

1. Open chrome://extensions
2. Turn on Developer mode
3. Click Load unpacked
4. Select the generated development output folder shown by WXT

### Load in Edge

1. Open edge://extensions
2. Turn on Developer mode
3. Click Load unpacked
4. Select the generated development output folder shown by WXT

## Production Build Artifacts

After building, artifacts are generated in:

- .output/chrome-mv3
- .output/edge-mv3

## Current Project Status

- Phase 0 to Phase 3 implementation completed in plan.md
- Domain parsing, grouping engine, browser integration, and verification tests are in place

## Troubleshooting

### WXT build fails with duplicate entrypoint name

Do not place test files inside src/entrypoints. Keep tests under src/tests or feature folders outside entrypoints.

### TypeScript cannot find chrome

Ensure dev dependency @types/chrome is installed:

```bash
pnpm add -D @types/chrome
```

## License

Private internal project.
