function assertNoRuntimeError(context: string): void {
  if (chrome.runtime.lastError) {
    throw new Error(`${context}: ${chrome.runtime.lastError.message ?? 'Unknown Chrome runtime error'}`);
  }
}

export async function updateGroupTitle(groupId: number, title: string): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.tabGroups.update(groupId, { title }, () => {
      if (chrome.runtime.lastError) {
        reject(
          new Error(
            `tabGroups.update failed: ${chrome.runtime.lastError.message ?? 'Unknown Chrome runtime error'}`,
          ),
        );
        return;
      }

      resolve();
    });
  });
}

export async function queryGroups(queryInfo: chrome.tabGroups.QueryInfo = {}): Promise<chrome.tabGroups.TabGroup[]> {
  return new Promise((resolve, reject) => {
    chrome.tabGroups.query(queryInfo, (groups) => {
      if (chrome.runtime.lastError) {
        reject(
          new Error(`tabGroups.query failed: ${chrome.runtime.lastError.message ?? 'Unknown Chrome runtime error'}`),
        );
        return;
      }

      resolve(groups);
    });
  });
}

export async function createReconcileAlarm(name: string, periodInMinutes: number): Promise<void> {
  chrome.alarms.create(name, {
    periodInMinutes,
  });
  assertNoRuntimeError('alarms.create failed');
}
