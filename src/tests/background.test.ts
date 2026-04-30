import { beforeEach, describe, expect, it, vi } from 'vitest';

const queueWindowMock = vi.fn();
const queueAllWindowsMock = vi.fn();
const createReconcileAlarmMock = vi.fn();

vi.mock('../lib/grouping/reconciler', () => ({
  createReconciler: () => ({
    queueWindow: queueWindowMock,
    queueAllWindows: queueAllWindowsMock,
    flushNow: vi.fn(),
  }),
}));

vi.mock('../lib/browser/groups', () => ({
  createReconcileAlarm: createReconcileAlarmMock,
}));

type Listener<T> = (arg: T) => void;

function createEvent<T>() {
  let handler: Listener<T> | null = null;

  return {
    addListener: vi.fn((listener: Listener<T>) => {
      handler = listener;
    }),
    trigger: (payload: T) => {
      if (handler) {
        handler(payload);
      }
    },
  };
}

describe('background setup', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();

    const onCreated = createEvent<chrome.tabs.Tab>();
    const onUpdated = {
      addListener: vi.fn(
        (listener: (tabId: number, changeInfo: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) => void) => {
          (onUpdated as { trigger?: typeof listener }).trigger = listener;
        },
      ),
      trigger: undefined as
        | ((tabId: number, changeInfo: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) => void)
        | undefined,
    };
    const onRemoved = {
      addListener: vi.fn((listener: (tabId: number, removeInfo: chrome.tabs.TabRemoveInfo) => void) => {
        (onRemoved as { trigger?: typeof listener }).trigger = listener;
      }),
      trigger: undefined as ((tabId: number, removeInfo: chrome.tabs.TabRemoveInfo) => void) | undefined,
    };
    const onInstalled = createEvent<chrome.runtime.InstalledDetails>();
    const onAlarm = createEvent<chrome.alarms.Alarm>();

    Object.defineProperty(globalThis, 'chrome', {
      configurable: true,
      value: {
        tabs: {
          onCreated,
          onUpdated,
          onRemoved,
        },
        runtime: {
          onInstalled,
          onMessage: {
            addListener: vi.fn(),
          },
        },
        windows: {
          getCurrent: vi.fn(),
        },
        alarms: {
          onAlarm,
        },
      },
    });
  });

  it('queues reconciliation for tab create/update/remove and startup signals', async () => {
    const module = await import('../entrypoints/background');
    module.setupBackground();

    const tabs = chrome.tabs as {
      onCreated: ReturnType<typeof createEvent<chrome.tabs.Tab>>;
      onUpdated: {
        trigger?: (tabId: number, changeInfo: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) => void;
      };
      onRemoved: {
        trigger?: (tabId: number, removeInfo: chrome.tabs.TabRemoveInfo) => void;
      };
    };

    tabs.onCreated.trigger({ windowId: 11 } as chrome.tabs.Tab);
    tabs.onUpdated.trigger?.(1, { url: 'https://example.com' }, { windowId: 12 } as chrome.tabs.Tab);
    tabs.onUpdated.trigger?.(1, {}, { windowId: 12 } as chrome.tabs.Tab);
    tabs.onRemoved.trigger?.(1, { windowId: 13, isWindowClosing: false });

    (chrome.runtime.onInstalled as ReturnType<typeof createEvent<chrome.runtime.InstalledDetails>>).trigger(
      {} as chrome.runtime.InstalledDetails,
    );
    (chrome.alarms.onAlarm as ReturnType<typeof createEvent<chrome.alarms.Alarm>>).trigger({
      name: module.RECONCILE_ALARM,
      scheduledTime: Date.now(),
    });

    expect(createReconcileAlarmMock).toHaveBeenCalledWith(module.RECONCILE_ALARM, 1);
    expect(queueWindowMock).toHaveBeenCalledWith(11);
    expect(queueWindowMock).toHaveBeenCalledWith(12);
    expect(queueWindowMock).toHaveBeenCalledWith(13);
    expect(queueAllWindowsMock).toHaveBeenCalledTimes(3);
  });
});
