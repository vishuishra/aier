import { describe, it, expect, vi, beforeEach } from 'vitest';

beforeEach(() => {
  vi.restoreAllMocks();

  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {
      tabGroups: {
        update: vi.fn(),
        query: vi.fn(),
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

import { updateGroupTitle, queryGroups, createReconcileAlarm } from './groups';

describe('updateGroupTitle', () => {
  it('updates title successfully', async () => {
    (chrome.tabGroups.update as ReturnType<typeof vi.fn>).mockImplementation(
      (_gid: number, _props: unknown, cb: () => void) => cb(),
    );

    await expect(updateGroupTitle(10, 'New Title')).resolves.toBeUndefined();
    expect(chrome.tabGroups.update).toHaveBeenCalledWith(10, { title: 'New Title' }, expect.any(Function));
  });

  it('rejects on runtime error', async () => {
    (chrome.tabGroups.update as ReturnType<typeof vi.fn>).mockImplementation(
      (_gid: number, _props: unknown, cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'Update failed' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    await expect(updateGroupTitle(10, 'Title')).rejects.toThrow('tabGroups.update failed');
  });
});

describe('queryGroups', () => {
  it('returns groups on success', async () => {
    const groups = [
      { id: 1, title: 'GitHub', color: 'blue', collapsed: false, windowId: 10 },
    ];
    (chrome.tabGroups.query as ReturnType<typeof vi.fn>).mockImplementation(
      (_q: unknown, cb: (g: typeof groups) => void) => cb(groups),
    );

    const result = await queryGroups({});
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('GitHub');
  });

  it('returns empty array when no groups', async () => {
    (chrome.tabGroups.query as ReturnType<typeof vi.fn>).mockImplementation(
      (_q: unknown, cb: (g: never[]) => void) => cb([]),
    );

    const result = await queryGroups({});
    expect(result).toHaveLength(0);
  });

  it('rejects on runtime error', async () => {
    (chrome.tabGroups.query as ReturnType<typeof vi.fn>).mockImplementation(
      (_q: unknown, cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'Query failed' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    await expect(queryGroups({})).rejects.toThrow('tabGroups.query failed');
  });
});

describe('createReconcileAlarm', () => {
  it('creates an alarm with the given period', async () => {
    await createReconcileAlarm('test-alarm', 5);
    expect(chrome.alarms.create).toHaveBeenCalledWith('test-alarm', { periodInMinutes: 5 });
  });
});
