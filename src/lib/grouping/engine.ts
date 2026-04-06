import { normalizeDomain } from '../domain/parser';
import type { GroupingOptions, GroupingPlan, TabGroupIntent, TabInput } from '../../types';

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
  const skippedTabIds: number[] = [];
  const tabsToUngroup = new Set<number>();
  const buckets = new Map<string, CandidateTab[]>();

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

    const normalizedDomain = normalizeDomain(tab.url, normalizedOptions.mode);
    if (!normalizedDomain) {
      skippedTabIds.push(tab.id);
      if (currentGroupId !== UNGROUPED_TAB_GROUP_ID) {
        tabsToUngroup.add(tab.id);
      }
      continue;
    }

    const bucketKey = buildBucketKey(tab.windowId, normalizedDomain.key);
    const candidateTab: CandidateTab = {
      id: tab.id,
      windowId: tab.windowId,
      domainKey: normalizedDomain.key,
      displayName: normalizedDomain.displayName,
      groupId: currentGroupId,
    };

    const existing = buckets.get(bucketKey);
    if (existing) {
      existing.push(candidateTab);
    } else {
      buckets.set(bucketKey, [candidateTab]);
    }
  }

  const groupIntents: TabGroupIntent[] = [];

  for (const [, bucketTabs] of buckets) {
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

    groupIntents.push({
      windowId: sortedBucketTabs[0].windowId,
      domainKey: sortedBucketTabs[0].domainKey,
      title: sortedBucketTabs[0].displayName,
      tabIds,
      tabsToGroup,
    });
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
