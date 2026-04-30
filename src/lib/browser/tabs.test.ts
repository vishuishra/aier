import { describe, it, expect, vi, beforeEach } from 'vitest';

// Set up chrome mock before imports
beforeEach(() => {
  vi.restoreAllMocks();

  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {
      tabs: {
        query: vi.fn(),
        group: vi.fn(),
        ungroup: vi.fn(),
        get: vi.fn(),
      },
      alarms: {
        create: vi.fn(),
      },
      runtime: {
        lastError: null as chrome.runtime.LastError | null,
      },
    },
  });
});

// Must import after chrome mock is available
import { queryTabs, queryTabsByWindow, groupTabs, ungroupTabs, getTab } from './tabs';

describe('queryTabs', () => {
  it('returns mapped TabInput array on success', async () => {
    const chromeTabs = [
      { id: 1, windowId: 10, url: 'https://example.com', pinned: false, groupId: -1, title: 'Example' },
      { id: 2, windowId: 10, url: 'https://github.com', pinned: true, groupId: 5, title: 'GitHub' },
    ];
    (chrome.tabs.query as ReturnType<typeof vi.fn>).mockImplementation(
      (_q: unknown, cb: (tabs: typeof chromeTabs) => void) => cb(chromeTabs),
    );

    const result = await queryTabs({});
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 1, windowId: 10, url: 'https://example.com', pinned: false, groupId: -1, title: 'Example' });
    expect(result[1].pinned).toBe(true);
  });

  it('filters out tabs without numeric id', async () => {
    const chromeTabs = [
      { id: 1, windowId: 10, url: 'https://a.com' },
      { id: undefined, windowId: 10, url: 'https://b.com' },
    ];
    (chrome.tabs.query as ReturnType<typeof vi.fn>).mockImplementation(
      (_q: unknown, cb: (tabs: typeof chromeTabs) => void) => cb(chromeTabs),
    );

    const result = await queryTabs({});
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
  });

  it('rejects on runtime error', async () => {
    (chrome.tabs.query as ReturnType<typeof vi.fn>).mockImplementation(
      (_q: unknown, cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'Tab query failed' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    await expect(queryTabs({})).rejects.toThrow('tabs.query failed');
  });
});

describe('queryTabsByWindow', () => {
  it('passes windowId to queryTabs', async () => {
    const chromeTabs = [{ id: 1, windowId: 42, url: 'https://a.com' }];
    (chrome.tabs.query as ReturnType<typeof vi.fn>).mockImplementation(
      (q: { windowId?: number }, cb: (tabs: typeof chromeTabs) => void) => {
        expect(q.windowId).toBe(42);
        cb(chromeTabs);
      },
    );

    const result = await queryTabsByWindow(42);
    expect(result).toHaveLength(1);
  });
});

describe('groupTabs', () => {
  it('returns null for empty tabIds', async () => {
    const result = await groupTabs([]);
    expect(result).toBeNull();
    expect(chrome.tabs.group).not.toHaveBeenCalled();
  });

  it('creates new group when no groupId provided', async () => {
    (chrome.tabs.group as ReturnType<typeof vi.fn>).mockImplementation(
      (_opts: unknown, cb: (gid: number) => void) => cb(99),
    );

    const result = await groupTabs([1, 2]);
    expect(result).toBe(99);
  });

  it('adds to existing group when groupId provided', async () => {
    (chrome.tabs.group as ReturnType<typeof vi.fn>).mockImplementation(
      (opts: { groupId?: number }, cb: (gid: number) => void) => {
        expect(opts.groupId).toBe(50);
        cb(50);
      },
    );

    const result = await groupTabs([1, 2], 50);
    expect(result).toBe(50);
  });

  it('rejects on runtime error', async () => {
    (chrome.tabs.group as ReturnType<typeof vi.fn>).mockImplementation(
      (_opts: unknown, cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'Group failed' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    await expect(groupTabs([1])).rejects.toThrow('tabs.group failed');
  });
});

describe('ungroupTabs', () => {
  it('resolves immediately for empty array', async () => {
    await ungroupTabs([]);
    expect(chrome.tabs.ungroup).not.toHaveBeenCalled();
  });

  it('ungroups tabs successfully', async () => {
    (chrome.tabs.ungroup as ReturnType<typeof vi.fn>).mockImplementation(
      (_ids: number[], cb: () => void) => cb(),
    );

    await expect(ungroupTabs([1, 2])).resolves.toBeUndefined();
  });

  it('rejects on runtime error', async () => {
    (chrome.tabs.ungroup as ReturnType<typeof vi.fn>).mockImplementation(
      (_ids: number[], cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'Ungroup failed' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    await expect(ungroupTabs([1])).rejects.toThrow('tabs.ungroup failed');
  });
});

describe('getTab', () => {
  it('returns TabInput on success', async () => {
    const tab = { id: 5, windowId: 10, url: 'https://a.com', pinned: false, groupId: -1, title: 'A' };
    (chrome.tabs.get as ReturnType<typeof vi.fn>).mockImplementation(
      (_id: number, cb: (t: typeof tab) => void) => cb(tab),
    );

    const result = await getTab(5);
    expect(result).toEqual({ id: 5, windowId: 10, url: 'https://a.com', pinned: false, groupId: -1, title: 'A' });
  });

  it('returns null when tab not found', async () => {
    (chrome.tabs.get as ReturnType<typeof vi.fn>).mockImplementation(
      (_id: number, cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'No tab with id: 999' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    const result = await getTab(999);
    expect(result).toBeNull();
  });

  it('rejects on unexpected runtime error', async () => {
    (chrome.tabs.get as ReturnType<typeof vi.fn>).mockImplementation(
      (_id: number, cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'Internal error' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    await expect(getTab(1)).rejects.toThrow('tabs.get failed');
  });

  it('returns null when tab has no id', async () => {
    (chrome.tabs.get as ReturnType<typeof vi.fn>).mockImplementation(
      (_id: number, cb: (t: Record<string, unknown>) => void) => cb({ windowId: 1 }),
    );

    const result = await getTab(1);
    expect(result).toBeNull();
  });
});
