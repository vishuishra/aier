import { queryTabs } from '../browser/tabs';
import { loadProtectedDomains, loadDomainRules } from '../storage/sync';
import { scoreTabs, type CleanerSuggestion, type CleanerTabInput, type ScorerOptions } from './scorer';

// ---------------------------------------------------------------------------
// Ignored tabs: tabs the user said "keep"
// ---------------------------------------------------------------------------

const ignoredTabIds = new Set<number>();

export function ignoreTab(tabId: number): void {
  ignoredTabIds.add(tabId);
}

export function isIgnored(tabId: number): boolean {
  return ignoredTabIds.has(tabId);
}

export function clearIgnored(): void {
  ignoredTabIds.clear();
}

// ---------------------------------------------------------------------------
// Build CleanerTabInput from real browser tabs
// ---------------------------------------------------------------------------

async function buildCleanerTabs(): Promise<CleanerTabInput[]> {
  const tabs = await queryTabs({});
  const now = Date.now();

  return tabs
    .filter((t) => t.url && t.id >= 0)
    .map((t) => ({
      id: t.id,
      windowId: t.windowId,
      url: t.url ?? '',
      title: t.title ?? '',
      pinned: t.pinned ?? false,
      active: false, // queryTabs doesn't include active state in TabInput, treat as inactive
      audible: false,
      groupId: t.groupId ?? -1,
      lastAccessed: now, // Chrome tabs API doesn't expose lastAccessed via query
      createdAt: 0,
    }));
}

// ---------------------------------------------------------------------------
// Generate suggestions
// ---------------------------------------------------------------------------

export async function generateSuggestions(
  options?: ScorerOptions,
): Promise<CleanerSuggestion[]> {
  const [protectedDomains, domainRules] = await Promise.all([
    loadProtectedDomains(),
    loadDomainRules(),
  ]);

  const cleanerTabs = await buildCleanerTabs();
  const now = Date.now();
  const suggestions = scoreTabs(cleanerTabs, now, protectedDomains, domainRules, options);

  // Filter out ignored tabs
  return suggestions.filter((s) => !ignoredTabIds.has(s.tabId));
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/** Mark tab as "keep" -- excluded from future suggestions this session */
export function ignoreSuggestion(tabId: number): void {
  ignoreTab(tabId);
}

/** Discard tab to free memory but keep it in the tab strip */
export async function discardTab(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.tabs.discard(tabId, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(`tabs.discard failed: ${chrome.runtime.lastError.message ?? 'unknown'}`));
        return;
      }
      resolve();
    });
  });
}

/** Close (remove) a tab */
export async function closeTab(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.tabs.remove(tabId, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(`tabs.remove failed: ${chrome.runtime.lastError.message ?? 'unknown'}`));
        return;
      }
      resolve();
    });
  });
}

/** Close multiple tabs at once */
export async function closeTabs(tabIds: number[]): Promise<void> {
  if (tabIds.length === 0) return;
  return new Promise((resolve, reject) => {
    chrome.tabs.remove(tabIds, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(`tabs.remove failed: ${chrome.runtime.lastError.message ?? 'unknown'}`));
        return;
      }
      resolve();
    });
  });
}

/** Discard multiple tabs at once */
export async function discardTabs(tabIds: number[]): Promise<void> {
  for (const tabId of tabIds) {
    await discardTab(tabId);
  }
}
