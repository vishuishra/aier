# Smart Tab Organizer - Development Roadmap

> **Stack:** WXT + TypeScript + React 19 + Tailwind v4 + Zustand + Dexie + Zod  
> **Target:** Chrome + Edge (v1) — Firefox planned for v2  
> **Goal:** Domain-first tab grouping with stable names that survive restarts

---

## 📦 Phase 0: Project Setup & Scaffold

**Goal:** Get the development environment ready and extension loading in browser

### Setup Tasks
- [x] Initialize WXT project with `pnpm create wxt`
- [x] Configure TypeScript in strict mode
- [x] Set up browser targets (Chrome, Edge) in `wxt.config.ts`
- [x] Add dependencies: React 19, Tailwind v4, Zustand, Dexie, Zod
- [x] Configure Tailwind CSS for extension pages
- [x] Set up Vitest for unit tests
- [x] Set up Playwright for E2E tests
- [ ] Configure ESLint and Prettier (optional)

### Extension Structure
- [x] Create background service worker entrypoint (`entrypoints/background.ts`)
- [x] Create dashboard entrypoint (`entrypoints/dashboard/`)
- [x] Create popup entrypoint (`entrypoints/popup/`)
- [x] Add basic manifest permissions: `tabs`, `tabGroups`, `storage`
- [x] Create folder structure: `lib/`, `components/`, `features/`, `types/`, `db/`

### Verification
- [x] Extension loads in Chrome dev mode
- [x] Dashboard page opens and renders
- [x] Popup opens and renders
- [x] Background service worker runs without errors
- [x] Hot reload works during development

---

## 🔍 Phase 1: Domain Parsing & Normalization

**Goal:** Build the core domain extraction logic with tests

### Implementation
- [x] Create `lib/domain/parser.ts` for URL parsing
- [x] Implement eTLD+1 extraction (e.g., `mail.google.com` → `google.com`)
- [x] Handle special URLs: `chrome://`, `about:blank`, `file://`, extension pages
- [x] Create domain grouping key generator
- [x] Add display name formatter for domain keys
- [x] Support exact-subdomain mode as optional flag

### Testing
- [x] Write unit tests for common domains
- [x] Test edge cases: localhost, IP addresses, data URLs
- [x] Test invalid/malformed URLs
- [x] Test special browser URLs

### Types
- [x] Define `DomainKey` type
- [x] Define `GroupingMode` type (`etld+1` | `exact-subdomain`)
- [x] Define `NormalizedDomain` interface

### Verification
- [x] All domain parsing tests pass
- [x] `github.com` and `gist.github.com` group together in eTLD+1 mode
- [x] `github.com` and `gist.github.com` stay separate in exact-subdomain mode

---

## 🎯 Phase 2: Grouping Engine (Core Logic)

**Goal:** Pure grouping functions that decide how tabs should be organized

### Implementation
- [x] Create `lib/grouping/engine.ts`
- [x] Implement `analyzeTabs(tabs: Tab[]): GroupingPlan` function
- [x] Group tabs by normalized domain key
- [x] Skip special tabs (e.g., pinned tabs based on settings)
- [x] Generate default group titles from domain
- [x] Detect tabs that need to be moved to groups
- [x] Detect tabs that need to be ungrouped

### Testing
- [x] Write tests for grouping 10 tabs across 3 domains
- [x] Test mixed pinned and unpinned tabs
- [x] Test tabs with no valid domain (should be skipped)
- [x] Test grouping plan generation

### Types
- [x] Define `GroupingPlan` interface
- [x] Define `TabGroupIntent` type
- [x] Define `GroupingOptions` interface

### Verification
- [x] Grouping logic is deterministic
- [x] Same input always produces same plan
- [x] No side effects in pure functions

---

## 🔄 Phase 3: Browser API Integration

**Goal:** Connect grouping logic to real Chrome tab events

### Implementation
- [x] Create `lib/browser/tabs.ts` wrapper for chrome.tabs
- [x] Create `lib/browser/groups.ts` wrapper for chrome.tabGroups
- [x] Implement reconciliation queue to batch updates
- [x] Create `applyGroupingPlan()` to execute grouping changes
- [x] Add debouncing to prevent event storms
- [x] Query tabs by window efficiently

### Event Listeners
- [x] Listen to `tabs.onCreated` → queue reconciliation
- [x] Listen to `tabs.onUpdated` → queue reconciliation (URL changes)
- [x] Listen to `tabs.onRemoved` → cleanup tracking
- [x] Listen to `runtime.onInstalled` → initial setup
- [x] Add periodic reconciliation via `alarms` API (optional)

### Testing
- [x] Manual test: Open 5 tabs from same domain → verify they group
- [x] Manual test: Open tab from different domain → verify new group
- [x] Manual test: Change tab URL → verify it regroups

### Verification
- [x] Tabs group automatically as you browse
- [x] No excessive regrouping flicker
- [x] Groups appear with domain-based names

---

## 💾 Phase 4: Persistence & Storage

**Goal:** Store custom labels and settings, survive restarts

### Schema Design
- [ ] Define Zod schema for settings (`lib/storage/schemas.ts`)
- [ ] Define Zod schema for custom labels
- [ ] Define Zod schema for domain rules
- [ ] Create storage migration system

### Sync Storage Implementation
- [ ] Create `lib/storage/sync.ts` wrapper
- [ ] Store user preferences (grouping mode, thresholds)
- [ ] Store custom group labels by domain key
- [ ] Store protected domains list
- [ ] Add storage quota monitoring

### Local Storage Implementation
- [ ] Set up Dexie database (`lib/db/index.ts`)
- [ ] Create `tabSnapshots` table for activity tracking
- [ ] Create `domainStats` table for usage patterns
- [ ] Create `restoreEvents` table for crash recovery

### Testing
- [ ] Test settings save and load
- [ ] Test label persistence across extension reload
- [ ] Test storage migration on schema changes

### Verification
- [ ] Settings persist after browser restart
- [ ] Custom group names don't disappear
- [ ] Storage usage stays within quotas

---

## 🏷️ Phase 5: Custom Naming & Title Restoration

**Goal:** User-renamed groups stay named correctly after restart/crash

### Implementation
- [ ] Create `lib/naming/manager.ts`
- [ ] Store custom label when user renames group
- [ ] Map domain key → custom label
- [ ] Restore custom label during reconciliation
- [ ] Add "lock name" feature (prevents auto-rename)
- [ ] Detect when browser auto-renames groups

### Event Handling
- [ ] Listen to `tabGroups.onUpdated` to detect manual renames
- [ ] Distinguish user rename from extension rename
- [ ] Save user renames immediately

### Testing
- [ ] Rename group to "Work" → reload extension → verify name persists
- [ ] Restart browser → verify custom names restore
- [ ] Test multiple windows with same domain

### Verification
- [ ] Renamed groups survive browser restart
- [ ] Groups are re-labeled correctly after regrouping
- [ ] No infinite rename loops

---

## ⚙️ Phase 6: Rules Engine

**Goal:** Let users customize behavior per domain

### Schema
- [ ] Define `DomainRule` Zod schema
- [ ] Support rule types: custom label, grouping mode, exclusions, cleaner settings
- [ ] Add rule priority/override system

### Implementation
- [ ] Create `lib/rules/engine.ts`
- [ ] Implement rule matching (exact domain, wildcard, regex)
- [ ] Apply rules during grouping
- [ ] Apply rules during cleanup
- [ ] Support rule conflicts (last-wins or priority-based)

### Storage
- [ ] Store rules in sync storage
- [ ] Add rule CRUD operations
- [ ] Validate rules on save

### Testing
- [ ] Test exact domain match
- [ ] Test wildcard domain match (`*.google.com`)
- [ ] Test rule precedence

### Verification
- [ ] Rule for `github.com → "Dev"` works
- [ ] Excluded domains don't get grouped
- [ ] Protected domains don't appear in cleaner suggestions

---

## 🎨 Phase 7: Dashboard UI (MVP)

**Goal:** Build the main user interface for managing tabs and groups

### Layout
- [ ] Create main dashboard layout with sidebar
- [ ] Add navigation: Overview, Groups, Cleaner, Rules, Settings
- [ ] Make responsive (handle narrow windows)

### Overview Page
- [ ] Show all windows and their groups
- [ ] Display tab count per group
- [ ] Show ungrouped tabs
- [ ] Add "Group This Window" button
- [ ] Add "Group All Windows" button

### Groups Management
- [ ] List all active groups with tabs
- [ ] Add inline rename controls
- [ ] Add "lock name" toggle per group
- [ ] Show domain for each group
- [ ] Add expand/collapse groups

### Rules Editor
- [ ] Create form to add/edit domain rules
- [ ] List existing rules with edit/delete actions
- [ ] Add validation and error display
- [ ] Show examples/help text

### Settings Page
- [ ] Toggle grouping mode (eTLD+1 vs exact subdomain)
- [ ] Set cleaner thresholds
- [ ] Configure protected domains
- [ ] Add import/export settings (optional)

### State Management
- [ ] Set up Zustand store for dashboard state
- [ ] Sync with browser storage on mount
- [ ] Handle optimistic UI updates

### Verification
- [ ] Dashboard loads quickly
- [ ] All actions work without console errors
- [ ] UI updates when tabs change in background

---

## 🧹 Phase 8: Smart Cleaner (MVP)

**Goal:** Suggest stale tabs for cleanup, non-destructively

### Heuristics
- [ ] Create `lib/cleaner/scorer.ts`
- [ ] Score tabs by `lastAccessed` timestamp
- [ ] Boost score for duplicate URLs
- [ ] Reduce score for pinned tabs (or exclude)
- [ ] Reduce score for audible/active tabs
- [ ] Reduce score for recently created tabs
- [ ] Apply domain rules (protected domains)

### Suggestion Engine
- [ ] Generate list of stale tab candidates
- [ ] Group suggestions by reason (e.g., "Inactive 7+ days", "Duplicate")
- [ ] Add confidence scores
- [ ] Limit suggestions to safe/obvious cases initially

### Actions
- [ ] Implement "Ignore" (mark as keep, exclude from future suggestions)
- [ ] Implement "Snooze" (hide tab, restore later)
- [ ] Implement "Discard" (free memory but keep in tab strip)
- [ ] Implement "Close" (remove tab)

### Dashboard Integration
- [ ] Create Cleaner page in dashboard
- [ ] Show suggested tabs with reasons
- [ ] Add bulk actions (select multiple, apply action)
- [ ] Show stats: tabs reviewed, space saved

### Testing
- [ ] Test scoring algorithm with mock tabs
- [ ] Verify pinned tabs are never suggested
- [ ] Test duplicate detection

### Verification
- [ ] Suggestions make sense
- [ ] No critical tabs are suggested
- [ ] Actions work without data loss

---

## 🔧 Phase 9: Session Repair & Restore

**Goal:** Rebuild correct grouping after browser restart/crash

### Startup Reconciliation
- [ ] Detect extension startup in service worker
- [ ] Query all tabs across all windows
- [ ] Load saved labels and rules
- [ ] Apply grouping plan to restore state
- [ ] Log restore event to local DB

### Crash Detection
- [ ] Check for ungrouped tabs that should be grouped
- [ ] Check for misnamed groups
- [ ] Detect duplicate groups for same domain

### Manual Repair
- [ ] Add "Repair This Window" button in dashboard
- [ ] Add "Repair All Windows" button
- [ ] Show restore history/logs

### Testing
- [ ] Restart browser with 20+ tabs → verify regrouping
- [ ] Crash Chrome → reopen → verify recovery
- [ ] Update extension → verify no data loss

### Verification
- [ ] Groups are recreated correctly after restart
- [ ] Custom labels are restored
- [ ] No tabs get lost or duplicated

---

## ✅ Phase 10: Testing & Quality

**Goal:** Achieve stability across browsers and edge cases

### Unit Tests
- [ ] Domain parsing: 100% coverage
- [ ] Grouping engine: core scenarios covered
- [ ] Rules engine: all rule types tested
- [ ] Cleaner scoring: edge cases tested
- [ ] Storage migrations: version upgrades tested

### Integration Tests (Playwright)
- [ ] Open tabs → verify grouping happens
- [ ] Rename group → reload → verify name persists
- [ ] Create rule → verify it applies
- [ ] Trigger cleaner → verify suggestions appear
- [ ] Restore session → verify recovery

### Browser Compatibility
- [ ] Test in Chrome (latest stable)
- [ ] Test in Edge (latest stable)
- [ ] Test in Firefox (latest stable)
- [ ] Document any browser-specific quirks

### Manual QA Checklist
- [ ] Install extension fresh
- [ ] Browse 10+ different sites
- [ ] Rename 3 groups
- [ ] Restart browser
- [ ] Verify groups and names restored
- [ ] Review cleaner suggestions
- [ ] Apply cleanup actions
- [ ] Verify no errors in console

### Verification
- [ ] All automated tests pass
- [ ] Manual testing checklist complete
- [ ] Known issues documented

---

## 📦 Phase 11: Packaging & Store Prep

**Goal:** Prepare for first public release

### Assets
- [ ] Design extension icons (16x16, 32x32, 48x48, 128x128)
- [ ] Create promotional images for store listing
- [ ] Take screenshots of dashboard, popup, grouping in action
- [ ] Write short description (132 chars max)
- [ ] Write long description (detailed feature list)

### Compliance
- [ ] Review and minimize permissions
- [ ] Write clear privacy policy
- [ ] Document data collection (if any)
- [ ] Declare single purpose statement
- [ ] Review Chrome Web Store policies
- [ ] Review Firefox Add-on policies

### Build
- [ ] Generate production builds: `wxt build`
- [ ] Generate Firefox build: `wxt build -b firefox`
- [ ] Generate Edge build: `wxt build -b edge`
- [ ] Create ZIP packages: `wxt zip`, `wxt zip -b firefox`
- [ ] Test production builds locally

### Documentation
- [ ] Write README.md for GitHub
- [ ] Write CHANGELOG.md
- [ ] Create user guide or FAQ (optional)
- [ ] Add LICENSE file

### Verification
- [ ] Production ZIPs are under 2GB
- [ ] No console errors in production build
- [ ] All features work in production mode

---

## 🚀 Phase 12: Store Submission

**Goal:** Go live on Chrome and Edge stores (Firefox planned for v2)

### Chrome Web Store
- [ ] Register Chrome Web Store developer account ($5 fee)
- [ ] Create new extension listing
- [ ] Upload Chrome ZIP
- [ ] Fill store listing (title, description, screenshots)
- [ ] Fill privacy practices questionnaire
- [ ] Add test instructions (if needed)
- [ ] Submit for review
- [ ] Monitor review status
- [ ] Publish after approval (or schedule deferred publish)

### Edge Add-ons
- [ ] Register Microsoft Partner Center account
- [ ] Create new Edge extension listing
- [ ] Upload Edge/Chrome ZIP
- [ ] Fill listing details
- [ ] Submit for review
- [ ] Publish after approval

### Post-Launch
- [ ] Monitor reviews and user feedback
- [ ] Track crash reports (if analytics added)
- [ ] Fix critical bugs quickly
- [ ] Plan v1.1 improvements

### Verification
- [ ] Extension is live on at least Chrome Web Store
- [ ] Users can install and use it
- [ ] No major issues reported in first week

---

## 🎯 Post-MVP Enhancements (Future)

Ideas for later versions:

- [ ] Side panel UI for quick access
- [ ] Workspace presets (save/restore group configurations)
- [ ] Advanced duplicate merging strategies
- [ ] Time-based auto-snooze
- [ ] Import/export rules as JSON
- [ ] Visual analytics dashboard (tab habits over time)
- [ ] Keyboard shortcuts for power users
- [ ] Tab group color customization
- [ ] Cloud sync (beyond browser sync)
- [ ] Share group configurations across team

---

## 📊 Success Metrics

Track these to measure product success:

- Extension installs and active users
- Average tabs grouped per user
- Custom rename usage frequency
- Cleaner suggestion acceptance rate
- Crash/restore recovery success rate
- User retention (30-day, 90-day)
- Store rating and reviews

---

## 💡 Key Architecture Decisions

1. **Derive groups from domain rules, not from browser group IDs**  
   → Enables recovery after crashes/restarts

2. **Queue reconciliation, don't regroup on every event**  
   → Prevents UI flicker and API storms

3. **Store only lightweight settings in sync storage**  
   → Avoids quota issues, keeps sync fast

4. **Start cleaner in suggestion mode, not auto-close**  
   → Builds user trust before automation

5. **Keep grouping logic pure and testable**  
   → Makes debugging easier, enables confidence in changes

---

**Status:** Ready for Phase 0 ðŸš€
