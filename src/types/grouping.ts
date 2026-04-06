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
}

export interface TabGroupIntent {
  windowId: number;
  domainKey: DomainKey;
  title: string;
  tabIds: number[];
  tabsToGroup: number[];
}

export interface GroupingPlan {
  groupIntents: TabGroupIntent[];
  tabsToUngroup: number[];
  skippedTabIds: number[];
  analyzedTabCount: number;
}
