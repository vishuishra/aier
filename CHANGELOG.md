# Changelog

All notable changes to Smart Tab Organizer will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] -- 2025-07-19

### Added

- Domain-first tab grouping by eTLD+1 with configurable options (skip pinned tabs, minimum tab threshold)
- Persistent group names that survive browser restarts and extension updates
- Custom domain rules: pin to named group, always isolate, or never group
- Smart cleanup suggestions based on duplicate detection, idle time, and tab age
- Protected domains list to exclude critical sites from cleanup suggestions
- Badge notifications showing stale tab count on the toolbar icon
- Session repair: automatic detection and fix of ungrouped, misnamed, and duplicate groups
- Full dashboard UI with pages for overview, groups, cleaner, rules, and settings
- Quick-action popup for triggering grouping and cleanup from the toolbar
- Queued reconciliation with debounce to batch tab events efficiently
- Storage migration support with schema versioning
- IndexedDB persistence for tab snapshots, domain statistics, and restore event history
- Zod validation for all persisted data at storage boundaries
- 161 unit tests across 15 test files
