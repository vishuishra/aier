# Privacy Policy -- Smart Tab Organizer

**Last updated:** July 2025

## Data Collection

Smart Tab Organizer does **not** collect, transmit, or share any personal data.

## Data Stored Locally

All data remains in your browser and is never sent to any server.

| Data | Storage Location | Purpose |
|------|-----------------|---------|
| Extension settings (grouping mode, thresholds) | `chrome.storage.sync` | Sync settings across signed-in browsers |
| Custom group labels and domain rules | `chrome.storage.sync` | Persist user overrides |
| Tab activity history (timestamps, visit counts) | IndexedDB (local) | Power stale-tab cleanup suggestions |
| Domain statistics | IndexedDB (local) | Track per-domain tab counts |
| Restore event logs | IndexedDB (local) | Display session repair history |

## Permissions

| Permission | Why It Is Needed |
|-----------|-----------------|
| `tabs` | Read tab URLs and titles to determine which domain group a tab belongs to |
| `tabGroups` | Create, update, and query Chrome tab groups |
| `storage` | Persist settings, custom labels, and domain rules |
| `alarms` | Schedule periodic reconciliation when the service worker restarts |
| `sessions` | Detect browser crashes and extension restarts for session repair |

## Third-Party Services

Smart Tab Organizer does not communicate with any third-party services, analytics providers, or remote servers.

## Host Permissions

No host permissions are requested. The extension reads tab URLs only through the `chrome.tabs` API, which provides the URL without requiring host-level access.

## Changes to This Policy

If this policy changes, the update will be published alongside the new extension version in this file and on the Chrome Web Store listing.

## Contact

For questions about this privacy policy, open an issue on the GitHub repository:
https://github.com/vishuishra/aier
