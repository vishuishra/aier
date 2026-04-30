import type { DomainKey, GroupingMode } from './domain';

export interface TabInput {
  id: number;
  windowId: number;
  url?: string;
  pinned?: boolean;
  groupId?: number;
  title?: string;
}

export interface GroupingOptions {
  mode?: GroupingMode;
  skipPinnedTabs?: boolean;
  minTabsPerGroup?: number;
  domainRules?: import('../lib/storage/schemas').DomainRulesList;
}

export interface TabGroupIntent {
  windowId: number;
  domainKey: DomainKey;
  title: string;
  tabIds: number[];
  tabsToGroup: number[];
  /** Label override from a matching domain rule, if any */
  ruleCustomLabel?: string;
}

export interface GroupingPlan {
  groupIntents: TabGroupIntent[];
  tabsToUngroup: number[];
  skippedTabIds: number[];
  analyzedTabCount: number;
}
