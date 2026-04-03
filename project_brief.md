## Plan: Tab Organizer Extension

Recommended direction: build a Manifest V3 extension around a domain-first grouping engine, not opener-tab relationships. Use a modern cross-browser stack so one codebase can ship to Chrome, Edge, and Firefox, and treat tab-group names as derived state that can be rebuilt after browser updates, crashes, or restores.

**Steps**
1. Create Doc 1 as the approval brief: stack recommendation, product idea, core behavior, feature list, and publishing path.
2. Lock the architecture in Doc 1: group by normalized domain, persist custom labels/rules, and rebuild titles/groups on startup and tab events.
3. After you approve Doc 1, create Doc 2 as the execution plan with build phases, technical modules, and verification steps.
4. After Doc 2 is approved, hand off to implementation and scaffold the repo.

**Decisions captured**
- First release target: Chrome + Edge (v1); Firefox planned for v2.
- Preferences should sync where possible.
- Main UX should be a dashboard/new-tab experience, not only a popup.

Because I’m in planning mode, I’m drafting the first Markdown document for approval below instead of writing workspace files yet.

## Draft Doc 1

# Smart Tab Organizer: Product + Stack Brief

## 1. Problem Statement

Current tab groupers often behave like session tools instead of organization tools. The main issues to fix are:

- Tabs opened from another page get grouped by opener relationship instead of actual site/domain.
- Browser updates, restarts, or crashes can break or rename groups.
- Group names are too fragile and need manual fixing.
- There is not enough intelligent cleanup for stale tabs.

This extension should organize tabs the way users expect: by domain first, with stable naming and recovery logic that survives browser churn.

## 2. Product Goal

Build a browser extension that automatically groups tabs from the same domain together, preserves meaningful group names, and helps users clean up stale tabs without losing important work.

## 3. Core Product Principles

- Group by domain, not by where the tab was opened from.
- Group names should be stable and recoverable.
- User overrides should win over automation.
- Cleanup should start non-destructive.
- The extension should feel reliable after crashes, updates, and restores.

## 4. Recommended Modern Tech Stack

### Primary recommendation

- WXT
Reason: modern framework for browser extensions, strong MV3 support, good multi-browser output, cleaner cross-browser workflow than rolling custom Vite config.
- TypeScript
Reason: tab/group state gets messy quickly; strong typing will reduce event-driven bugs.
- React 19
Reason: best fit for a rich dashboard UI and settings/rules management.
- Tailwind CSS v4
Reason: fast styling without heavy component-framework lock-in.
- Zustand
Reason: light client-side state management for dashboard filters, selection, rules editor, and cleaner UI.
- Dexie + IndexedDB
Reason: better than using only extension storage for larger local metadata such as tab activity history, cleanup heuristics, snapshots, and restore context.
- chrome.storage.sync + chrome.storage.local
Reason: sync small user preferences and rules; keep heavier operational data local.
- Zod
Reason: validate settings/rules schema and protect migrations.
- Vitest
Reason: fast unit testing for grouping rules, naming logic, and cleanup heuristics.
- Playwright
Reason: browser-level testing is important for extension behavior across tab creation, grouping, restore, and cleanup flows.

### Why this stack over alternatives

- WXT over Plasmo:
WXT is the better fit here because this product needs transparent multi-browser packaging and less framework magic around manifest behavior.
- Dexie over only chrome.storage:
sync quotas are too small for richer local tab intelligence.
- React dashboard over popup-only UI:
this extension needs room for rule editing, cleanup review, restore history, and group management.

## 5. Proposed Architecture

### Extension surfaces

- Background service worker:
handles tab events, grouping engine, restore/reconciliation logic, alarms, and storage coordination.
- Dashboard page:
main control center for groups, rules, cleanup suggestions, and history.
- Popup:
quick actions only, such as “Group this window now” or “Open dashboard”.
- Optional side panel later:
useful, but not required for v1 because the main UX is the dashboard.

### Core modules

- Domain normalization engine
Converts URLs into grouping keys, preferably eTLD+1 by default.
- Group reconciliation engine
Detects current browser state and fixes grouping/titles when tabs change.
- Naming engine
Generates stable group names from domain, with support for persistent custom labels.
- Rules engine
Supports domain overrides like always pin, never auto-clean, exact-subdomain grouping, custom label.
- Smart cleaner engine
Scores tabs using recency, pinned state, audible state, discard state, duplicates, and user rules.
- Persistence layer
Splits synced user settings from larger local metadata.

## 6. Your Ideas + Combined Feature Set

### Must-have features

- Automatically group tabs by domain.
- Ignore opener-tab relationships as the main grouping rule.
- Preserve group names after browser restart, crash, or update.
- Allow manual rename that stays persistent.
- Regroup tabs automatically when new tabs are created or URLs change.
- Let users trigger “Group current window” and “Group all windows”.

### Strong additions

- Rename lock
If a user gives a group a custom name, the extension keeps restoring that name.
- Domain rule editor
Examples: `github.com -> Dev`, `docs.google.com -> Research`, `youtube.com -> Media`.
- Exact subdomain mode
Advanced option for users who want `mail.google.com` and `docs.google.com` split.
- Duplicate tab detector
Flag or merge duplicate tabs within the same domain group.
- Session repair
After crash/restore, scan current tabs and rebuild groups and titles.
- Smart cleaner
Suggest actions for stale tabs based on inactivity and context.
- Snooze tabs
Temporarily hide/archive tabs and restore them later.
- One-click discard
Use browser discard instead of immediate close for safer cleanup.
- Focus mode
Collapse or isolate only selected groups for deep work.

### Smart cleaner ideas

Start non-destructive in v1:

- Suggest stale tabs instead of auto-closing them immediately.
- Use inactivity score based on `lastAccessed`, pinned status, audible status, and recent tab activation.
- Never suggest closing pinned tabs by default.
- Prefer discard or snooze before close.
- Allow rules like “never clean work domains” and “always clean shopping tabs after 7 days”.

## 7. Data Strategy

### Sync storage

Use synced storage only for:

- user preferences
- grouping mode
- custom labels
- cleaner rules
- allowlist/blocklist domains

### Local storage / IndexedDB

Use local-only storage for:

- tab activity snapshots
- restore metadata
- cleaner scoring history
- recently grouped windows
- session repair state

This keeps sync lean and avoids storage quota problems.

## 8. Browser and Platform Constraints

- Use Manifest V3.
- Background logic must run in a service worker.
- No remote hosted code.
- Chrome tab group IDs are session-based, so they should not be treated as stable identifiers.
- Group titles should be recomputed from persisted rules and current tabs.

## 9. Suggested MVP

### V1

- Domain-based grouping
- Stable naming
- Manual rename persistence
- Dashboard UI
- Regroup on tab create/update
- Group current window / all windows
- Basic settings sync
- Basic smart cleaner suggestions

### V1.5

- Duplicate detection
- Session repair tools
- Domain rules editor
- Snooze/discard workflows

### V2

- Cross-device polish
- Advanced analytics
- Optional side panel
- Better restore history and workspace modes

## 10. Publishing Plan

### Before publishing

- Finalize extension name and branding.
- Create icons for all required store sizes.
- Write short and long descriptions.
- Prepare screenshots and promo assets.
- Write privacy disclosures clearly.
- Confirm requested permissions are minimal and justified.

### Chrome Web Store first-time flow

- Register a Chrome Web Store developer account.
- Build the production ZIP.
- Upload the ZIP in the developer dashboard.
- Fill out store listing details.
- Complete privacy and single-purpose declarations.
- Add test instructions if review needs them.
- Submit for review.
- Optionally use deferred publishing so release timing stays under control.

### Edge Add-ons

- Reuse the Chromium build with minor packaging adjustments if needed.
- Create the listing and submit through Microsoft’s store flow.

### Firefox Add-ons (v2)

- Build the Firefox package separately.
- Verify manifest/browser compatibility.
- Provide source ZIP if required by the store review flow.
- Submit with Firefox-specific review requirements in mind.

### Later automation

Once the first manual release is stable:

- Use WXT ZIP commands for repeatable builds.
- Add CI for packaging.
- Add automated store submission later through WXT submit.

## 11. Recommendation

Recommended build path:

- WXT
- TypeScript
- React 19
- Tailwind CSS v4
- Zustand
- Dexie
- Zod
- Vitest
- Playwright

Recommended product stance:

- Domain-first grouping
- Persistent custom labels
- Dashboard-first UX
- Non-destructive smart cleanup
- Cross-browser from day one

## 12. What Doc 2 Should Cover After Approval

- repo scaffolding
- extension entrypoints
- grouping engine design
- storage schema
- event lifecycle
- dashboard information architecture
- smart cleaner heuristics
- testing strategy
- release checklist

If you approve this draft, I’ll turn the next step into the second, execution-focused Markdown plan. If you want changes first, reply with edits like:

1. change the stack
2. reduce browser scope
3. make popup the main UI
4. make cleaner more aggressive
5. split groups by exact subdomain instead of base domain
