import { analyzeTabs } from './engine';
import { applyGroupingPlan } from './apply';
import { queryTabs, queryTabsByWindow } from '../browser/tabs';
import type { GroupingOptions, TabInput } from '../../types';

const ALL_WINDOWS = -1;

export interface Reconciler {
  queueWindow(windowId: number): void;
  queueAllWindows(): void;
  flushNow(): Promise<void>;
}

export interface ReconcilerOptions {
  debounceMs?: number;
  groupingOptions?: GroupingOptions;
  onError?: (error: unknown) => void;
}

function groupTabsByWindow(tabs: TabInput[]): Map<number, TabInput[]> {
  const byWindow = new Map<number, TabInput[]>();
  for (const tab of tabs) {
    const current = byWindow.get(tab.windowId);
    if (current) {
      current.push(tab);
    } else {
      byWindow.set(tab.windowId, [tab]);
    }
  }

  return byWindow;
}

export function createReconciler(options: ReconcilerOptions = {}): Reconciler {
  const debounceMs = options.debounceMs ?? 250;
  const pendingWindows = new Set<number>();
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let isRunning = false;

  const run = async (): Promise<void> => {
    if (isRunning) {
      return;
    }
    isRunning = true;

    try {
      const windowsToProcess = Array.from(pendingWindows);
      pendingWindows.clear();

      if (windowsToProcess.length === 0) {
        return;
      }

      if (windowsToProcess.includes(ALL_WINDOWS)) {
        const allTabs = await queryTabs({});
        const tabsByWindow = groupTabsByWindow(allTabs);
        for (const [, windowTabs] of tabsByWindow) {
          const plan = analyzeTabs(windowTabs, options.groupingOptions);
          await applyGroupingPlan(plan, windowTabs);
        }
        return;
      }

      for (const windowId of windowsToProcess.sort((a, b) => a - b)) {
        const windowTabs = await queryTabsByWindow(windowId);
        const plan = analyzeTabs(windowTabs, options.groupingOptions);
        await applyGroupingPlan(plan, windowTabs);
      }
    } catch (error) {
      options.onError?.(error);
    } finally {
      isRunning = false;
      if (pendingWindows.size > 0) {
        schedule();
      }
    }
  };

  const schedule = (): void => {
    if (timerId !== null) {
      clearTimeout(timerId);
    }

    timerId = setTimeout(() => {
      timerId = null;
      void run();
    }, debounceMs);
  };

  return {
    queueWindow(windowId: number): void {
      pendingWindows.add(windowId);
      schedule();
    },

    queueAllWindows(): void {
      pendingWindows.add(ALL_WINDOWS);
      schedule();
    },

    async flushNow(): Promise<void> {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      await run();
    },
  };
}
