/// <reference types="chrome" />

import { defineBackground } from 'wxt/sandbox';
import { createReconcileAlarm } from '../lib/browser/groups';
import { createReconciler } from '../lib/grouping/reconciler';
import { handleGroupTitleChange } from '../lib/naming/manager';
import { updateBadge } from '../lib/cleaner/badge';

export const RECONCILE_ALARM = 'smart-tab-organizer-reconcile';

export function setupBackground(): void {
  const reconciler = createReconciler({
    debounceMs: 200,
    onError: (error) => {
      console.error('Reconciliation failed', error);
    },
  });

  chrome.tabs.onCreated.addListener((tab) => {
    reconciler.queueWindow(tab.windowId);
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (tabId < 0) {
      return;
    }

    if (!changeInfo.url) {
      return;
    }

    reconciler.queueWindow(tab.windowId);
  });

  chrome.tabs.onRemoved.addListener((_tabId, removeInfo) => {
    reconciler.queueWindow(removeInfo.windowId);
  });

  // Detect user renames of tab groups and persist them
  if (chrome.tabGroups?.onUpdated) {
    chrome.tabGroups.onUpdated.addListener((group) => {
      void handleGroupTitleChange(
        group.id,
        { title: group.title, color: group.color, collapsed: group.collapsed },
        (gid) =>
          new Promise((resolve) => {
            chrome.tabs.query({ groupId: gid }, (tabs) => resolve(tabs ?? []));
          }),
      );
    });
  }

  chrome.runtime.onInstalled.addListener(() => {
    reconciler.queueAllWindows();
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.action === 'groupCurrentWindow') {
      chrome.windows.getCurrent((win) => {
        if (win?.id != null) {
          reconciler.queueWindow(win.id);
        }
      });
      sendResponse({ ok: true });
    } else if (message?.action === 'groupAllWindows') {
      reconciler.queueAllWindows();
      sendResponse({ ok: true });
    }
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === RECONCILE_ALARM) {
      reconciler.queueAllWindows();
      void updateBadge();
    }
  });

  void createReconcileAlarm(RECONCILE_ALARM, 1);
  reconciler.queueAllWindows();
  void updateBadge();
}

export default defineBackground(setupBackground);
