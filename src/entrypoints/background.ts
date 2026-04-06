/// <reference types="chrome" />

import { defineBackground } from 'wxt/sandbox';
import { createReconcileAlarm } from '../lib/browser/groups';
import { createReconciler } from '../lib/grouping/reconciler';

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

  chrome.runtime.onInstalled.addListener(() => {
    reconciler.queueAllWindows();
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === RECONCILE_ALARM) {
      reconciler.queueAllWindows();
    }
  });

  void createReconcileAlarm(RECONCILE_ALARM, 1);
  reconciler.queueAllWindows();
}

export default defineBackground(setupBackground);
