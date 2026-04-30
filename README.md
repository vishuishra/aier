# Aier - The Smart Tab Organizer

A Chrome/Edge browser extension that automatically groups tabs by domain, keeps group names across restarts, and suggests stale tabs to close.

## Features

- **Domain-first grouping** -- tabs from the same site are grouped automatically by eTLD+1
- **Persistent group names** -- custom labels and auto-generated names survive restarts and crashes
- **Smart cleanup** -- identifies duplicate, old, and idle tabs you might want to close
- **Custom domain rules** -- pin domains to named groups, isolate them, or exclude them from grouping
- **Protected domains** -- mark critical sites so they are never suggested for cleanup
- **Session repair** -- detects and fixes ungrouped, misnamed, or duplicate groups after crashes
- **Dashboard** -- manage groups, rules, labels, cleanup suggestions, and settings in one place
- **Badge notifications** -- toolbar icon shows how many stale tabs need attention

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | WXT (Manifest V3, multi-browser) |
| Language | TypeScript (strict mode) |
| UI | React 19 + Tailwind CSS v4 |
| State | Zustand (dashboard), chrome.storage (persistence) |
| Local DB | Dexie (IndexedDB wrapper) |
| Validation | Zod |
| Unit tests | Vitest |
| E2E tests | Playwright |
| Package manager | pnpm |

## Prerequisites

- Node.js 20 or newer
- pnpm 10 or newer
- Google Chrome or Microsoft Edge

## Setup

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

On Windows PowerShell, if pnpm is not recognized, add your npm global bin path and reopen the terminal:

```powershell
$env:Path += ";$env:APPDATA\npm"
```

## Commands

| Purpose | Command |
| --- | --- |
| Start dev mode (hot reload) | `pnpm dev` |
| Build for Chrome | `pnpm build` |
| Build for Edge | `pnpm build:edge` |
| Create Chrome zip | `pnpm zip` |
| Create Edge zip | `pnpm zip:edge` |
| Run unit tests | `pnpm test --run` |
| Run E2E tests | `pnpm test:e2e` |
| Generate PNG icons from SVG | `node scripts/generate-icons.mjs` |

## Loading the Extension

1. Run `pnpm dev` to start the dev server.
2. Open your browser's extension management page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
3. Enable Developer mode.
4. Click **Load unpacked** and select the `.output/chrome-mv3` (or `edge-mv3`) folder.

## Production Build

```bash
pnpm build       # Chrome
pnpm build:edge  # Edge
pnpm zip         # Chrome Web Store zip
pnpm zip:edge    # Edge Add-ons zip
```

Artifacts are generated in `.output/chrome-mv3` and `.output/edge-mv3`.

## Project Structure

```
src/
  entrypoints/
    background.ts          # Service worker
    popup/                 # Quick-action popup
    dashboard/             # Main management UI
  lib/
    browser/               # chrome.* API wrappers
    domain/                # URL parsing, eTLD+1 normalization
    grouping/              # Pure grouping engine
    naming/                # Title generation, label persistence
    rules/                 # Domain rule matching
    cleaner/               # Stale-tab scoring, suggestions
    storage/               # Sync/local storage helpers, Zod schemas
    restore/               # Session repair logic
  components/              # Shared React components
  features/                # Feature-scoped UI (groups, rules, cleaner, settings)
  db/                      # Dexie database setup
  types/                   # Shared TypeScript types
```

## Privacy

No data is collected or transmitted. All data stays in your browser. See [PRIVACY.md](PRIVACY.md) for details.

## License

MIT. See [LICENSE](LICENSE).

## Troubleshooting

### WXT build fails with duplicate entrypoint name

Do not place test files inside `src/entrypoints`. Keep tests under `src/tests` or feature folders outside entrypoints.

### TypeScript cannot find chrome

Ensure `@types/chrome` is installed:

```bash
pnpm add -D @types/chrome
```

## License

Private internal project.
