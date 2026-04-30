import { getDomainKey } from '../domain/parser';
import { resolveEffectForDomain } from '../rules/engine';
import type { DomainRulesList } from '../storage/schemas';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CleanerTabInput {
  id: number;
  windowId: number;
  url: string;
  title: string;
  pinned: boolean;
  active: boolean;
  audible: boolean;
  groupId: number;
  lastAccessed: number;
  /** When the tab object was created (epoch ms). Falls back to 0 if unknown. */
  createdAt: number;
}

export type StalenessReason =
  | 'inactive'
  | 'duplicate'
  | 'inactive_and_duplicate';

export interface CleanerSuggestion {
  tabId: number;
  windowId: number;
  url: string;
  title: string;
  domainKey: string;
  score: number;
  reasons: StalenessReason[];
  lastAccessed: number;
}

export interface ScorerOptions {
  /** Tabs inactive longer than this (ms) get a staleness score. Default: 7 days */
  inactiveThresholdMs?: number;
  /** Extra weight for tabs inactive beyond threshold. Default: 1.0 per day */
  inactiveWeightPerDay?: number;
  /** Score boost for duplicate URLs. Default: 30 */
  duplicateBoost?: number;
  /** Score reduction for recently created tabs (< this ms ago). Default: 1 hour */
  recentCreationThresholdMs?: number;
  /** Minimum score to include in suggestions. Default: 10 */
  minimumScore?: number;
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * ONE_DAY_MS;

const DEFAULT_OPTIONS: Required<ScorerOptions> = {
  inactiveThresholdMs: SEVEN_DAYS_MS,
  inactiveWeightPerDay: 1.0,
  duplicateBoost: 30,
  recentCreationThresholdMs: ONE_HOUR_MS,
  minimumScore: 10,
};

function mergeOptions(options?: ScorerOptions): Required<ScorerOptions> {
  return {
    inactiveThresholdMs: options?.inactiveThresholdMs ?? DEFAULT_OPTIONS.inactiveThresholdMs,
    inactiveWeightPerDay: options?.inactiveWeightPerDay ?? DEFAULT_OPTIONS.inactiveWeightPerDay,
    duplicateBoost: options?.duplicateBoost ?? DEFAULT_OPTIONS.duplicateBoost,
    recentCreationThresholdMs: options?.recentCreationThresholdMs ?? DEFAULT_OPTIONS.recentCreationThresholdMs,
    minimumScore: options?.minimumScore ?? DEFAULT_OPTIONS.minimumScore,
  };
}

// ---------------------------------------------------------------------------
// Scorer
// ---------------------------------------------------------------------------

export function scoreTabs(
  tabs: CleanerTabInput[],
  now: number,
  protectedDomains: string[],
  domainRules: DomainRulesList,
  options?: ScorerOptions,
): CleanerSuggestion[] {
  const opts = mergeOptions(options);
  const protectedSet = new Set(protectedDomains);

  // Build URL frequency map for duplicate detection
  const urlCounts = new Map<string, number>();
  for (const tab of tabs) {
    const count = urlCounts.get(tab.url) ?? 0;
    urlCounts.set(tab.url, count + 1);
  }

  const suggestions: CleanerSuggestion[] = [];

  for (const tab of tabs) {
    // Never suggest pinned tabs
    if (tab.pinned) continue;

    // Never suggest active/audible tabs
    if (tab.active) continue;
    if (tab.audible) continue;

    const domainKey = getDomainKey(tab.url) ?? '';

    // Skip protected domains
    if (protectedSet.has(domainKey)) continue;

    // Check domain rules for protectedFromCleanup
    if (domainRules.length > 0) {
      const effect = resolveEffectForDomain(domainKey, domainRules);
      if (effect.protectedFromCleanup) continue;
    }

    let score = 0;
    const reasons: StalenessReason[] = [];

    // Inactive scoring
    const inactiveMs = now - tab.lastAccessed;
    if (inactiveMs >= opts.inactiveThresholdMs) {
      const inactiveDays = inactiveMs / ONE_DAY_MS;
      score += inactiveDays * opts.inactiveWeightPerDay;
      reasons.push('inactive');
    }

    // Duplicate scoring
    const urlCount = urlCounts.get(tab.url) ?? 1;
    if (urlCount > 1) {
      score += opts.duplicateBoost;
      if (reasons.includes('inactive')) {
        // Replace with combined reason
        reasons.length = 0;
        reasons.push('inactive_and_duplicate');
      } else {
        reasons.push('duplicate');
      }
    }

    // Reduce score for recently created tabs
    const ageMs = now - tab.createdAt;
    if (tab.createdAt > 0 && ageMs < opts.recentCreationThresholdMs) {
      score *= 0.25;
    }

    // Floor at zero
    score = Math.max(0, score);

    if (score < opts.minimumScore) continue;

    suggestions.push({
      tabId: tab.id,
      windowId: tab.windowId,
      url: tab.url,
      title: tab.title,
      domainKey,
      score: Math.round(score * 100) / 100,
      reasons,
      lastAccessed: tab.lastAccessed,
    });
  }

  // Sort by score descending
  suggestions.sort((a, b) => b.score - a.score);

  return suggestions;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function formatReason(reason: StalenessReason): string {
  switch (reason) {
    case 'inactive':
      return 'Inactive 7+ days';
    case 'duplicate':
      return 'Duplicate tab';
    case 'inactive_and_duplicate':
      return 'Inactive + duplicate';
  }
}

export function formatLastAccessed(lastAccessed: number, now: number): string {
  const diffMs = now - lastAccessed;
  const days = Math.floor(diffMs / ONE_DAY_MS);
  if (days < 1) return 'Today';
  if (days === 1) return '1 day ago';
  return `${days} days ago`;
}
