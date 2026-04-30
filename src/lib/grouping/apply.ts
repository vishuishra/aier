import { updateGroupTitle } from '../browser/groups';
import { groupTabs, ungroupTabs } from '../browser/tabs';
import { resolveGroupTitle, markExtensionRename } from '../naming/manager';
import type { GroupingPlan, TabInput } from '../../types';

const UNGROUPED_TAB_GROUP_ID = -1;

function getExistingGroupIds(tabIds: number[], tabsById: Map<number, TabInput>): number[] {
  const ids = new Set<number>();
  for (const tabId of tabIds) {
    const tab = tabsById.get(tabId);
    if (tab && typeof tab.groupId === 'number' && tab.groupId >= 0) {
      ids.add(tab.groupId);
    }
  }

  return Array.from(ids).sort((a, b) => a - b);
}

export async function applyGroupingPlan(plan: GroupingPlan, tabs: TabInput[]): Promise<void> {
  const tabsById = new Map<number, TabInput>();
  for (const tab of tabs) {
    tabsById.set(tab.id, tab);
  }

  if (plan.tabsToUngroup.length > 0) {
    await ungroupTabs(plan.tabsToUngroup);
    for (const tabId of plan.tabsToUngroup) {
      const tab = tabsById.get(tabId);
      if (tab) {
        tab.groupId = UNGROUPED_TAB_GROUP_ID;
      }
    }
  }

  // Track which Chrome group IDs have been claimed by an intent.
  // Prevents a tab that changed domains from "stealing" its old group
  // for the new domain's intent.
  const claimedGroups = new Set<number>();

  for (const intent of plan.groupIntents) {
    const existingGroupIds = getExistingGroupIds(intent.tabIds, tabsById)
      .filter((gid) => !claimedGroups.has(gid));

    const targetGroupId =
      existingGroupIds.length > 0
        ? existingGroupIds[0]
        : await groupTabs(intent.tabIds.length > 0 ? intent.tabIds : intent.tabsToGroup);

    if (targetGroupId === null) {
      continue;
    }

    claimedGroups.add(targetGroupId);

    const tabsNeedingMove: number[] = [];
    for (const tabId of intent.tabIds) {
      const tab = tabsById.get(tabId);
      if (!tab || tab.groupId !== targetGroupId) {
        tabsNeedingMove.push(tabId);
      }
    }

    if (tabsNeedingMove.length > 0) {
      await groupTabs(tabsNeedingMove, targetGroupId);
      for (const tabId of tabsNeedingMove) {
        const tab = tabsById.get(tabId);
        if (tab) {
          tab.groupId = targetGroupId;
        }
      }
    }

    // Rule custom labels take priority over naming manager labels
    const resolvedTitle = intent.ruleCustomLabel
      ? intent.ruleCustomLabel
      : await resolveGroupTitle(intent.domainKey, intent.title);
    markExtensionRename(targetGroupId);
    await updateGroupTitle(targetGroupId, resolvedTitle);

    if (existingGroupIds.length > 1) {
      const mergeGroupIds = existingGroupIds.slice(1);
      for (const mergedGroupId of mergeGroupIds) {
        const movedTabIds = intent.tabIds.filter((tabId) => tabsById.get(tabId)?.groupId === mergedGroupId);
        if (movedTabIds.length > 0) {
          await groupTabs(movedTabIds, targetGroupId);
          for (const tabId of movedTabIds) {
            const tab = tabsById.get(tabId);
            if (tab) {
              tab.groupId = targetGroupId;
            }
          }
        }
      }
    }
  }
}
