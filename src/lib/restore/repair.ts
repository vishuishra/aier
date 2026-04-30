import { queryTabs } from '../browser/tabs';
import { queryGroups, updateGroupTitle } from '../browser/groups';
import { analyzeTabs } from '../grouping/engine';
import { applyGroupingPlan } from '../grouping/apply';
import { loadDomainRules, loadCustomLabels, loadSettings } from '../storage/sync';
import { resolveLabelsForRestore, markExtensionRename } from '../naming/manager';
import { getDomainKey } from '../domain/parser';
import { db, type RestoreEvent } from '../../db';
import type { GroupingOptions, TabInput } from '../../types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type RestoreTrigger = 'crash' | 'restart' | 'update' | 'manual';

export interface RepairReport {
  windowId: number | null; // null = all windows
  trigger: RestoreTrigger;
  tabCount: number;
  groupsRestored: number;
  labelsRestored: number;
  duplicateGroupsMerged: number;
}

// ---------------------------------------------------------------------------
// Diagnosis: detect problems that need repair
// ---------------------------------------------------------------------------

export interface WindowDiagnosis {
  windowId: number;
  ungroupedThatShouldBeGrouped: number[];
  misnamedGroups: Array<{ groupId: number; currentTitle: string; expectedTitle: string }>;
  duplicateGroups: Array<{ domainKey: string; groupIds: number[] }>;
}

export async function diagnoseWindow(windowId: number): Promise<WindowDiagnosis> {
  const [tabs, groups, rules, labels] = await Promise.all([
    queryTabs({ windowId }),
    queryGroups({ windowId }),
    loadDomainRules(),
    loadCustomLabels(),
  ]);

  const settings = await loadSettings();
  const options: GroupingOptions = {
    mode: settings.groupingMode,
    skipPinnedTabs: settings.skipPinnedTabs,
    minTabsPerGroup: settings.minTabsPerGroup,
    domainRules: rules,
  };

  const plan = analyzeTabs(tabs, options);

  // 1) Find ungrouped tabs that the plan says should be grouped
  const ungroupedThatShouldBeGrouped: number[] = [];
  for (const intent of plan.groupIntents) {
    for (const tabId of intent.tabsToGroup) {
      ungroupedThatShouldBeGrouped.push(tabId);
    }
  }

  // 2) Find misnamed groups
  const misnamedGroups: WindowDiagnosis['misnamedGroups'] = [];
  const groupMap = new Map<number, chrome.tabGroups.TabGroup>();
  for (const g of groups) {
    groupMap.set(g.id, g);
  }

  // Build a map of groupId -> domainKey from current tab state
  const groupDomainMap = new Map<number, string>();
  for (const tab of tabs) {
    if (tab.groupId != null && tab.groupId >= 0 && tab.url) {
      const dk = getDomainKey(tab.url);
      if (dk && !groupDomainMap.has(tab.groupId)) {
        groupDomainMap.set(tab.groupId, dk);
      }
    }
  }

  for (const [groupId, domainKey] of groupDomainMap) {
    const chromeGroup = groupMap.get(groupId);
    if (!chromeGroup) continue;

    const custom = labels[domainKey];
    const expectedTitle = custom?.label ?? domainKey;
    if (chromeGroup.title !== expectedTitle && expectedTitle) {
      misnamedGroups.push({ groupId, currentTitle: chromeGroup.title ?? '', expectedTitle });
    }
  }

  // 3) Detect duplicate groups for the same domain
  const domainToGroups = new Map<string, number[]>();
  for (const [groupId, domainKey] of groupDomainMap) {
    const existing = domainToGroups.get(domainKey);
    if (existing) {
      existing.push(groupId);
    } else {
      domainToGroups.set(domainKey, [groupId]);
    }
  }

  const duplicateGroups: WindowDiagnosis['duplicateGroups'] = [];
  for (const [domainKey, groupIds] of domainToGroups) {
    if (groupIds.length > 1) {
      duplicateGroups.push({ domainKey, groupIds });
    }
  }

  return {
    windowId,
    ungroupedThatShouldBeGrouped,
    misnamedGroups,
    duplicateGroups,
  };
}

// ---------------------------------------------------------------------------
// Repair: fix a single window
// ---------------------------------------------------------------------------

export async function repairWindow(
  windowId: number,
  trigger: RestoreTrigger,
): Promise<RepairReport> {
  const [tabs, rules, labels] = await Promise.all([
    queryTabs({ windowId }),
    loadDomainRules(),
    loadCustomLabels(),
  ]);

  const settings = await loadSettings();
  const options: GroupingOptions = {
    mode: settings.groupingMode,
    skipPinnedTabs: settings.skipPinnedTabs,
    minTabsPerGroup: settings.minTabsPerGroup,
    domainRules: rules,
  };

  // Re-run full grouping
  const plan = analyzeTabs(tabs, options);
  await applyGroupingPlan(plan, tabs);

  // Restore custom labels on all groups in this window
  const groups = await queryGroups({ windowId });
  const restoreContexts: Array<{ groupId: number; domainKey: string }> = [];

  for (const group of groups) {
    // Find a tab in this group to determine the domain
    const tabInGroup = tabs.find((t) => t.groupId === group.id && t.url);
    if (!tabInGroup?.url) continue;
    const dk = getDomainKey(tabInGroup.url);
    if (!dk) continue;
    restoreContexts.push({ groupId: group.id, domainKey: dk });
  }

  const labelMap = await resolveLabelsForRestore(restoreContexts);
  let labelsRestored = 0;
  for (const [groupId, label] of labelMap) {
    markExtensionRename(groupId);
    await updateGroupTitle(groupId, label);
    labelsRestored++;
  }

  const report: RepairReport = {
    windowId,
    trigger,
    tabCount: tabs.length,
    groupsRestored: plan.groupIntents.length,
    labelsRestored,
    duplicateGroupsMerged: 0, // applyGroupingPlan handles merging internally
  };

  // Log to DB
  await logRestoreEvent(windowId, report, trigger);

  return report;
}

// ---------------------------------------------------------------------------
// Repair all windows
// ---------------------------------------------------------------------------

export async function repairAllWindows(
  trigger: RestoreTrigger,
): Promise<RepairReport[]> {
  const allTabs = await queryTabs({});
  const windowIds = new Set(allTabs.map((t) => t.windowId));
  const reports: RepairReport[] = [];

  for (const windowId of windowIds) {
    const report = await repairWindow(windowId, trigger);
    reports.push(report);
  }

  return reports;
}

// ---------------------------------------------------------------------------
// Startup restore: called once when the service worker starts
// ---------------------------------------------------------------------------

export async function startupRestore(): Promise<RepairReport[]> {
  return repairAllWindows('restart');
}

// ---------------------------------------------------------------------------
// DB logging
// ---------------------------------------------------------------------------

async function logRestoreEvent(
  windowId: number,
  report: RepairReport,
  trigger: RestoreTrigger,
): Promise<void> {
  try {
    const event: RestoreEvent = {
      windowId,
      restoredAt: Date.now(),
      tabCount: report.tabCount,
      groupCount: report.groupsRestored,
      trigger,
    };
    await db.restoreEvents.add(event);
  } catch {
    // Non-critical: don't break restore if logging fails
  }
}

// ---------------------------------------------------------------------------
// History: query past restore events
// ---------------------------------------------------------------------------

export async function getRestoreHistory(limit = 50): Promise<RestoreEvent[]> {
  return db.restoreEvents.orderBy('restoredAt').reverse().limit(limit).toArray();
}

export async function clearRestoreHistory(): Promise<void> {
  await db.restoreEvents.clear();
}
