# Smart Tab Organizer -- Workspace Instructions

## Project Overview

Chrome/Edge browser extension (v1) that automatically groups tabs by domain (not opener relationship), preserves group names across restarts/crashes, and provides smart tab cleanup suggestions. Firefox support is planned for v2.

- **Phase:** Pre-code, planning complete -- see [plan.md](../plan.md) for the phase-wise roadmap
- **Product brief:** see [project_brief.md](../project_brief.md) for stack rationale and feature set

## Stack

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

## Architecture Rules

1. **Domain-first grouping** -- Group tabs by eTLD+1, never by opener-tab lineage
2. **Ephemeral group IDs** -- Never persist Chrome tab-group IDs; derive group identity from domain rules + current tab URLs
3. **Queued reconciliation** -- Batch tab events, debounce, then reconcile affected windows; never regroup the entire browser on every event
4. **Pure logic, thin wrappers** -- Keep grouping/naming/cleaner logic in pure functions under `lib/`; isolate all `chrome.*` API calls behind wrappers in `lib/browser/`
5. **Non-destructive cleanup** -- Smart cleaner starts in suggestion mode; never auto-close tabs without explicit user action
6. **User overrides win** -- Custom labels and rules always take precedence over auto-generated names
7. **Sync storage is small** -- Only settings, rules, and labels go in `storage.sync` (100 KB limit); activity history, snapshots, and heuristics go in IndexedDB via Dexie

## Build & Test Commands

```sh
pnpm install          # Install dependencies
pnpm dev              # Dev server with hot reload
pnpm build            # Production build (Chrome)
pnpm build:edge       # Production build (Edge)
pnpm test             # Run unit tests (Vitest)
pnpm test:e2e         # Run E2E tests (Playwright)
pnpm zip              # ZIP for Chrome Web Store
pnpm zip:edge         # ZIP for Edge Add-ons
```

> Commands use WXT conventions. Exact scripts will be defined in `package.json` during Phase 0.

## Project Structure (Target)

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

## Coding Conventions

- **No emojis anywhere** -- Do not use emojis in code, comments, commit messages, logs, markdown files, or any generated output
- **No logic in event listeners** -- Listeners should only enqueue work; actual logic lives in `lib/`
- **Every `lib/` module must be testable without browser APIs** -- Use dependency injection or thin wrappers
- **Zod schemas for all persisted data** -- Settings, rules, labels, and DB records must validate through Zod
- **Prefer `async/await`** over callbacks for all Chrome API calls
- **Handle `chrome.runtime.lastError`** and 429 retry-after in browser wrappers
- **No `any` types** -- Use `unknown` + Zod parsing at system boundaries

## Browser API Permissions

Only request what's needed:

| Permission | Reason |
|-----------|--------|
| `tabs` | Query tab URLs, titles, state |
| `tabGroups` | Create/update/query groups |
| `storage` | Persist settings and labels |
| `alarms` | Periodic reconciliation |
| `sessions` | Crash/restore awareness |

## Key Pitfalls

- Chrome tab-group IDs reset every session -- always rebuild from persisted domain->label mappings
- `storage.sync` has a 100 KB total / 8 KB per-item limit -- keep payloads lean
- Service workers can be killed -- use `chrome.alarms` for periodic work, not `setInterval`
- `tabGroups` API is Chrome 89+ / MV3+ only -- Edge supports the same Chromium-based API; Firefox uses a different grouping model and is scoped to v2

## GitHub Repo Target

- For any request to create a pull request or merge code, always use the `aier` repository.
