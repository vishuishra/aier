import { normalizeDomain } from '../domain/parser';
import { resolveEffectForTab } from '../rules/engine';
import type { GroupingOptions, GroupingPlan, TabGroupIntent, TabInput } from '../../types';
import type { DomainRulesList } from '../storage/schemas';

const UNGROUPED_TAB_GROUP_ID = -1;

const DEFAULT_OPTIONS: Required<GroupingOptions> = {
  mode: 'etld+1',
  skipPinnedTabs: true,
  minTabsPerGroup: 2,
};

interface CandidateTab {
  id: number;
  windowId: number;
  domainKey: string;
  displayName: string;
  groupId: number;
}

function normalizeOptions(options?: GroupingOptions): Required<GroupingOptions> {
  return {
    mode: options?.mode ?? DEFAULT_OPTIONS.mode,
    skipPinnedTabs: options?.skipPinnedTabs ?? DEFAULT_OPTIONS.skipPinnedTabs,
    minTabsPerGroup: Math.max(2, options?.minTabsPerGroup ?? DEFAULT_OPTIONS.minTabsPerGroup),
  };
}

function tabGroupId(tab: TabInput): number {
  return tab.groupId ?? UNGROUPED_TAB_GROUP_ID;
}

function buildBucketKey(windowId: number, domainKey: string): string {
  return `${windowId}:${domainKey}`;
}

export function analyzeTabs(tabs: TabInput[], options?: GroupingOptions): GroupingPlan {
  const normalizedOptions = normalizeOptions(options);
  const rules: DomainRulesList = options?.domainRules ?? [];
  const skippedTabIds: number[] = [];
  const tabsToUngroup = new Set<number>();
  const buckets = new Map<string, CandidateTab[]>();
  // Track rule-based custom labels per bucket key so we can attach them to intents
  const bucketRuleLabels = new Map<string, string>();

  for (const tab of tabs) {
    const currentGroupId = tabGroupId(tab);

    if (!tab.url) {
      skippedTabIds.push(tab.id);
      if (currentGroupId !== UNGROUPED_TAB_GROUP_ID) {
        tabsToUngroup.add(tab.id);
      }
      continue;
    }

    if (normalizedOptions.skipPinnedTabs && tab.pinned) {
      skippedTabIds.push(tab.id);
      if (currentGroupId !== UNGROUPED_TAB_GROUP_ID) {
        tabsToUngroup.add(tab.id);
      }
      continue;
    }

    // First pass: normalize with the global mode to get a domain key for rule lookup
    const prelimDomain = normalizeDomain(tab.url, normalizedOptions.mode);
    if (!prelimDomain) {
      skippedTabIds.push(tab.id);
      if (currentGroupId !== UNGROUPED_TAB_GROUP_ID) {
        tabsToUngroup.add(tab.id);
      }
      continue;
    }

    // Check rules for this domain (against both hostname and domain key)
    const effect = rules.length > 0
      ? resolveEffectForTab(prelimDomain.hostname, prelimDomain.key, rules)
      : null;

    // Excluded domains are skipped and ungrouped
    if (effect?.excluded) {
      skippedTabIds.push(tab.id);
      if (currentGroupId !== UNGROUPED_TAB_GROUP_ID) {
        tabsToUngroup.add(tab.id);
      }
      continue;
    }

    // If the rule overrides grouping mode, re-normalize with the per-domain mode
    const effectiveMode = effect?.groupingMode ?? normalizedOptions.mode;
    const normalizedDomain = effectiveMode !== normalizedOptions.mode
      ? normalizeDomain(tab.url, effectiveMode) ?? prelimDomain
      : prelimDomain;

    const bucketKey = buildBucketKey(tab.windowId, normalizedDomain.key);
    const candidateTab: CandidateTab = {
      id: tab.id,
      windowId: tab.windowId,
      domainKey: normalizedDomain.key,
      displayName: normalizedDomain.displayName,
      groupId: currentGroupId,
    };

    // Store rule custom label for the bucket (first match wins per bucket)
    if (effect?.customLabel && !bucketRuleLabels.has(bucketKey)) {
      bucketRuleLabels.set(bucketKey, effect.customLabel);
    }

    const existing = buckets.get(bucketKey);
    if (existing) {
      existing.push(candidateTab);
    } else {
      buckets.set(bucketKey, [candidateTab]);
    }
  }

  const groupIntents: TabGroupIntent[] = [];

  for (const [bucketKey, bucketTabs] of buckets) {
    const sortedBucketTabs = [...bucketTabs].sort((a, b) => a.id - b.id);
    if (sortedBucketTabs.length < normalizedOptions.minTabsPerGroup) {
      for (const tab of sortedBucketTabs) {
        if (tab.groupId !== UNGROUPED_TAB_GROUP_ID) {
          tabsToUngroup.add(tab.id);
        }
      }
      continue;
    }

    const tabIds = sortedBucketTabs.map((tab) => tab.id);
    const tabsToGroup = sortedBucketTabs
      .filter((tab) => tab.groupId === UNGROUPED_TAB_GROUP_ID)
      .map((tab) => tab.id);

    const ruleLabel = bucketRuleLabels.get(bucketKey);

    const intent: TabGroupIntent = {
      windowId: sortedBucketTabs[0].windowId,
      domainKey: sortedBucketTabs[0].domainKey,
      title: ruleLabel ?? sortedBucketTabs[0].displayName,
      tabIds,
      tabsToGroup,
    };

    if (ruleLabel) {
      intent.ruleCustomLabel = ruleLabel;
    }

    groupIntents.push(intent);
  }

  groupIntents.sort((a, b) => {
    if (a.windowId !== b.windowId) {
      return a.windowId - b.windowId;
    }
    return a.domainKey.localeCompare(b.domainKey);
  });

  return {
    groupIntents,
    tabsToUngroup: Array.from(tabsToUngroup).sort((a, b) => a - b),
    skippedTabIds: [...skippedTabIds].sort((a, b) => a - b),
    analyzedTabCount: tabs.length,
  };
}
