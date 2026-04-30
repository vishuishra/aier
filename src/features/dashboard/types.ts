export type DashboardPage = 'overview' | 'groups' | 'cleaner' | 'rules' | 'settings';

export interface TabInfo {
  id: number;
  title: string;
  url: string;
  favIconUrl: string | undefined;
  pinned: boolean;
  groupId: number;
}

export interface GroupInfo {
  groupId: number;
  title: string;
  color: string;
  collapsed: boolean;
  domainKey: string;
  tabs: TabInfo[];
  isLocked: boolean;
}

export interface WindowInfo {
  windowId: number;
  groups: GroupInfo[];
  ungroupedTabs: TabInfo[];
  totalTabs: number;
}
