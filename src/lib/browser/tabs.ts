import type { TabInput } from '../../types';

function assertNoRuntimeError(context: string): void {
  if (chrome.runtime.lastError) {
    throw new Error(`${context}: ${chrome.runtime.lastError.message ?? 'Unknown Chrome runtime error'}`);
  }
}

function toTabInput(tab: chrome.tabs.Tab): TabInput {
  return {
    id: tab.id ?? -1,
    windowId: tab.windowId,
    url: tab.url,
    pinned: tab.pinned,
    groupId: tab.groupId,
    title: tab.title,
  };
}

export async function queryTabs(queryInfo: chrome.tabs.QueryInfo = {}): Promise<TabInput[]> {
  return new Promise((resolve, reject) => {
    chrome.tabs.query(queryInfo, (tabs) => {
      if (chrome.runtime.lastError) {
        reject(
          new Error(`tabs.query failed: ${chrome.runtime.lastError.message ?? 'Unknown Chrome runtime error'}`),
        );
        return;
      }

      resolve(tabs.filter((tab) => typeof tab.id === 'number').map(toTabInput));
    });
  });
}

export async function queryTabsByWindow(windowId: number): Promise<TabInput[]> {
  return queryTabs({ windowId });
}

export async function groupTabs(tabIds: number[], groupId?: number): Promise<number | null> {
  if (tabIds.length === 0) {
    return null;
  }

  const groupOptions: chrome.tabs.GroupOptions = groupId
    ? { tabIds, groupId }
    : {
        tabIds,
      };

  return new Promise((resolve, reject) => {
    chrome.tabs.group(groupOptions, (resultGroupId) => {
      if (chrome.runtime.lastError) {
        reject(
          new Error(`tabs.group failed: ${chrome.runtime.lastError.message ?? 'Unknown Chrome runtime error'}`),
        );
        return;
      }

      resolve(resultGroupId);
    });
  });
}

export async function ungroupTabs(tabIds: number[]): Promise<void> {
  if (tabIds.length === 0) {
    return;
  }

  return new Promise((resolve, reject) => {
    chrome.tabs.ungroup(tabIds, () => {
      if (chrome.runtime.lastError) {
        reject(
          new Error(`tabs.ungroup failed: ${chrome.runtime.lastError.message ?? 'Unknown Chrome runtime error'}`),
        );
        return;
      }

      resolve();
    });
  });
}

export async function getTab(tabId: number): Promise<TabInput | null> {
  return new Promise((resolve, reject) => {
    chrome.tabs.get(tabId, (tab) => {
      if (chrome.runtime.lastError) {
        const message = chrome.runtime.lastError.message ?? '';
        if (message.includes('No tab with id')) {
          resolve(null);
          return;
        }

        reject(new Error(`tabs.get failed: ${message || 'Unknown Chrome runtime error'}`));
        return;
      }

      if (!tab || typeof tab.id !== 'number') {
        resolve(null);
        return;
      }

      resolve(toTabInput(tab));
    });
  });
}

export async function createAlarm(name: string, alarmInfo: chrome.alarms.AlarmCreateInfo): Promise<void> {
  chrome.alarms.create(name, alarmInfo);
  assertNoRuntimeError('alarms.create failed');
}
