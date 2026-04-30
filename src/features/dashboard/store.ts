import { create } from 'zustand';
import type { DashboardPage, GroupInfo, TabInfo, WindowInfo } from './types';
import type { Settings, DomainRulesList, CustomLabelsMap, DomainRule } from '../../lib/storage/schemas';
import {
  loadSettings,
  saveSettings as persistSettings,
  loadCustomLabels,
  loadDomainRules,
  saveDomainRules,
  setCustomLabel,
  removeCustomLabel,
  loadProtectedDomains,
  saveProtectedDomains,
} from '../../lib/storage/sync';
import {
  addRule as addRuleToStorage,
  updateRule as updateRuleInStorage,
  removeRule as removeRuleFromStorage,
} from '../../lib/rules/engine';
import { lockGroupName, unlockGroupName } from '../../lib/naming/manager';
import { getDomainKey } from '../../lib/domain/parser';
import { analyzeTabs } from '../../lib/grouping/engine';
import { applyGroupingPlan } from '../../lib/grouping/apply';
import { queryTabs } from '../../lib/browser/tabs';

interface DashboardState {
  activePage: DashboardPage;
  loading: boolean;
  windows: WindowInfo[];
  settings: Settings;
  rules: DomainRulesList;
  labels: CustomLabelsMap;
  protectedDomains: string[];

  setActivePage: (page: DashboardPage) => void;
  fetchAll: () => Promise<void>;
  saveSettings: (settings: Settings) => Promise<void>;
  addRule: (rule: DomainRule) => Promise<void>;
  updateRule: (index: number, rule: DomainRule) => Promise<void>;
  deleteRule: (index: number) => Promise<void>;
  renameGroup: (domainKey: string, label: string) => Promise<void>;
  removeLabel: (domainKey: string) => Promise<void>;
  lockGroup: (domainKey: string) => Promise<void>;
  unlockGroup: (domainKey: string) => Promise<void>;
  groupWindow: (windowId: number) => Promise<void>;
  groupAllWindows: () => Promise<void>;
  saveProtectedDomains: (domains: string[]) => Promise<void>;
  repairWindow: (windowId: number) => Promise<RepairReport | null>;
  repairAllWindows: () => Promise<RepairReport[]>;
  restoreHistory: RestoreEvent[];
  fetchRestoreHistory: () => Promise<void>;
  clearRestoreHistory: () => Promise<void>;
}

async function buildWindowInfos(labels: CustomLabelsMap): Promise<WindowInfo[]> {
  const tabs = await queryTabs({});
  const groups = await new Promise<chrome.tabGroups.TabGroup[]>((resolve) => {
    chrome.tabGroups.query({}, (g) => resolve(g ?? []));
  });

  const groupMap = new Map<number, chrome.tabGroups.TabGroup>();
  for (const g of groups) {
    groupMap.set(g.id, g);
  }

  const windowMap = new Map<number, { grouped: Map<number, TabInfo[]>; ungrouped: TabInfo[] }>();

  for (const tab of tabs) {
    const windowId = tab.windowId;
    if (!windowMap.has(windowId)) {
      windowMap.set(windowId, { grouped: new Map(), ungrouped: [] });
    }
    const entry = windowMap.get(windowId)!;

    const tabInfo: TabInfo = {
      id: tab.id,
      title: tab.title ?? '(no title)',
      url: tab.url ?? '',
      favIconUrl: undefined,
      pinned: tab.pinned ?? false,
      groupId: tab.groupId ?? -1,
    };

    if (tabInfo.groupId >= 0) {
      if (!entry.grouped.has(tabInfo.groupId)) {
        entry.grouped.set(tabInfo.groupId, []);
      }
      entry.grouped.get(tabInfo.groupId)!.push(tabInfo);
    } else {
      entry.ungrouped.push(tabInfo);
    }
  }

  const windowInfos: WindowInfo[] = [];

  for (const [windowId, entry] of windowMap) {
    const groupInfos: GroupInfo[] = [];

    for (const [groupId, groupTabs] of entry.grouped) {
      const chromeGroup = groupMap.get(groupId);
      const firstUrl = groupTabs.find((t) => t.url)?.url;
      const domainKey = firstUrl ? getDomainKey(firstUrl) ?? '' : '';
      const isLocked = labels[domainKey]?.locked === true;

      groupInfos.push({
        groupId,
        title: chromeGroup?.title ?? '',
        color: chromeGroup?.color ?? 'grey',
        collapsed: chromeGroup?.collapsed ?? false,
        domainKey,
        tabs: groupTabs,
        isLocked,
      });
    }

    groupInfos.sort((a, b) => a.title.localeCompare(b.title));

    windowInfos.push({
      windowId,
      groups: groupInfos,
      ungroupedTabs: entry.ungrouped,
      totalTabs: entry.ungrouped.length + Array.from(entry.grouped.values()).reduce((s, t) => s + t.length, 0),
    });
  }

  windowInfos.sort((a, b) => a.windowId - b.windowId);
  return windowInfos;
}

export const useDashboardStore = create<DashboardState>((set, get) => ({
  activePage: 'overview',
  loading: true,
  windows: [],
  settings: { groupingMode: 'etld+1', skipPinnedTabs: true, minTabsPerGroup: 2, reconcileIntervalMinutes: 1 },
  rules: [],
  labels: {},
  protectedDomains: [],
  restoreHistory: [],

  setActivePage: (page) => set({ activePage: page }),

  fetchAll: async () => {
    set({ loading: true });
    const [settings, rules, labels, protectedDomains] = await Promise.all([
      loadSettings(),
      loadDomainRules(),
      loadCustomLabels(),
      loadProtectedDomains(),
    ]);
    const windows = await buildWindowInfos(labels);
    set({ settings, rules, labels, protectedDomains, windows, loading: false });
  },

  saveSettings: async (settings) => {
    await persistSettings(settings);
    set({ settings });
  },

  addRule: async (rule) => {
    const rules = await addRuleToStorage(rule);
    set({ rules });
  },

  updateRule: async (index, rule) => {
    const rules = await updateRuleInStorage(index, rule);
    set({ rules });
  },

  deleteRule: async (index) => {
    const rules = await removeRuleFromStorage(index);
    set({ rules });
  },

  renameGroup: async (domainKey, label) => {
    await setCustomLabel(domainKey, label, false);
    const labels = await loadCustomLabels();
    set({ labels });
  },

  removeLabel: async (domainKey) => {
    await removeCustomLabel(domainKey);
    const labels = await loadCustomLabels();
    set({ labels });
  },

  lockGroup: async (domainKey) => {
    await lockGroupName(domainKey);
    const labels = await loadCustomLabels();
    const windows = await buildWindowInfos(labels);
    set({ labels, windows });
  },

  unlockGroup: async (domainKey) => {
    await unlockGroupName(domainKey);
    const labels = await loadCustomLabels();
    const windows = await buildWindowInfos(labels);
    set({ labels, windows });
  },

  groupWindow: async (windowId) => {
    const allTabs = await queryTabs({ windowId });
    const { settings, rules } = get();
    const plan = analyzeTabs(allTabs, { mode: settings.groupingMode, skipPinnedTabs: settings.skipPinnedTabs, minTabsPerGroup: settings.minTabsPerGroup, domainRules: rules });
    await applyGroupingPlan(plan, allTabs);
    await get().fetchAll();
  },

  groupAllWindows: async () => {
    const allTabs = await queryTabs({});
    const { settings, rules } = get();
    const byWindow = new Map<number, typeof allTabs>();
    for (const tab of allTabs) {
      if (!byWindow.has(tab.windowId)) byWindow.set(tab.windowId, []);
      byWindow.get(tab.windowId)!.push(tab);
    }
    for (const [, windowTabs] of byWindow) {
      const plan = analyzeTabs(windowTabs, { mode: settings.groupingMode, skipPinnedTabs: settings.skipPinnedTabs, minTabsPerGroup: settings.minTabsPerGroup, domainRules: rules });
      await applyGroupingPlan(plan, windowTabs);
    }
    await get().fetchAll();
  },

  saveProtectedDomains: async (domains) => {
    await saveProtectedDomains(domains);
    set({ protectedDomains: domains });
  },

  repairWindow: async (windowId) => {
    const response = await chrome.runtime.sendMessage({ action: 'repairWindow', windowId });
    await get().fetchAll();
    await get().fetchRestoreHistory();
    return (response as { ok: boolean; report: RepairReport })?.report ?? null;
  },

  repairAllWindows: async () => {
    const response = await chrome.runtime.sendMessage({ action: 'repairAllWindows' });
    await get().fetchAll();
    await get().fetchRestoreHistory();
    return (response as { ok: boolean; reports: RepairReport[] })?.reports ?? [];
  },

  fetchRestoreHistory: async () => {
    const history = await getRestoreHistory(50);
    set({ restoreHistory: history });
  },

  clearRestoreHistory: async () => {
    await clearRestoreHistory();
    set({ restoreHistory: [] });
  },
}));
