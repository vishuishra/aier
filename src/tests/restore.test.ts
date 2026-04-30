import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { TabInput, GroupingPlan, TabGroupIntent } from '../types';

// ---------------------------------------------------------------------------
// Mocks -- must be set up before importing the module under test
// ---------------------------------------------------------------------------

const mockQueryTabs = vi.fn<() => Promise<TabInput[]>>();
const mockQueryGroups = vi.fn<() => Promise<Array<{ id: number; title?: string; color: string; collapsed: boolean; windowId: number }>>>();
const mockUpdateGroupTitle = vi.fn<(groupId: number, title: string) => Promise<void>>();
const mockAnalyzeTabs = vi.fn<(tabs: TabInput[], options: unknown) => GroupingPlan>();
const mockApplyGroupingPlan = vi.fn<(plan: GroupingPlan, tabs: TabInput[]) => Promise<void>>();
const mockLoadDomainRules = vi.fn<() => Promise<unknown[]>>();
const mockLoadCustomLabels = vi.fn<() => Promise<Record<string, { label: string; locked: boolean }>>>();
const mockLoadSettings = vi.fn<() => Promise<{
  groupingMode: string;
  skipPinnedTabs: boolean;
  minTabsPerGroup: number;
  reconcileIntervalMinutes: number;
}>>();
const mockResolveLabelsForRestore = vi.fn<() => Promise<Map<number, string>>>();
const mockMarkExtensionRename = vi.fn();
const mockDbAdd = vi.fn<() => Promise<number>>();

vi.mock('../lib/browser/tabs', () => ({
  queryTabs: (...args: unknown[]) => mockQueryTabs(...(args as [])),
}));

vi.mock('../lib/browser/groups', () => ({
  queryGroups: (...args: unknown[]) => mockQueryGroups(...(args as [])),
  updateGroupTitle: (...args: unknown[]) => mockUpdateGroupTitle(...(args as [number, string])),
}));

vi.mock('../lib/grouping/engine', () => ({
  analyzeTabs: (...args: unknown[]) => mockAnalyzeTabs(...(args as [TabInput[], unknown])),
}));

vi.mock('../lib/grouping/apply', () => ({
  applyGroupingPlan: (...args: unknown[]) => mockApplyGroupingPlan(...(args as [GroupingPlan, TabInput[]])),
}));

vi.mock('../lib/storage/sync', () => ({
  loadDomainRules: () => mockLoadDomainRules(),
  loadCustomLabels: () => mockLoadCustomLabels(),
  loadSettings: () => mockLoadSettings(),
}));

vi.mock('../lib/naming/manager', () => ({
  resolveLabelsForRestore: (...args: unknown[]) => mockResolveLabelsForRestore(...(args as [])),
  markExtensionRename: (...args: unknown[]) => mockMarkExtensionRename(...(args as [])),
}));

vi.mock('../db', () => ({
  db: {
    restoreEvents: {
      add: (...args: unknown[]) => mockDbAdd(...(args as [])),
      orderBy: () => ({
        reverse: () => ({
          limit: () => ({
            toArray: () => Promise.resolve([]),
          }),
        }),
      }),
      clear: () => Promise.resolve(),
    },
  },
}));

import {
  diagnoseWindow,
  repairWindow,
  repairAllWindows,
  startupRestore,
  getRestoreHistory,
  clearRestoreHistory,
} from '../lib/restore/repair';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function makeTab(overrides: Partial<TabInput> = {}): TabInput {
  return {
    id: 1,
    windowId: 100,
    url: 'https://example.com/page',
    title: 'Example',
    pinned: false,
    groupId: -1,
    ...overrides,
  };
}

const DEFAULT_SETTINGS = {
  groupingMode: 'etld+1' as const,
  skipPinnedTabs: true,
  minTabsPerGroup: 2,
  reconcileIntervalMinutes: 1,
};

function makePlan(intents: TabGroupIntent[] = [], tabsToUngroup: number[] = []): GroupingPlan {
  return { groupIntents: intents, tabsToUngroup, skippedTabIds: [], analyzedTabCount: 0 };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
  mockLoadSettings.mockResolvedValue(DEFAULT_SETTINGS);
  mockLoadDomainRules.mockResolvedValue([]);
  mockLoadCustomLabels.mockResolvedValue({});
  mockDbAdd.mockResolvedValue(1);
});

describe('diagnoseWindow', () => {
  it('detects ungrouped tabs that should be grouped', async () => {
    const tabs = [
      makeTab({ id: 1, groupId: -1 }),
      makeTab({ id: 2, groupId: -1, url: 'https://example.com/other' }),
    ];
    mockQueryTabs.mockResolvedValue(tabs);
    mockQueryGroups.mockResolvedValue([]);

    const intent: TabGroupIntent = {
      windowId: 100,
      domainKey: 'example.com',
      title: 'example.com',
      tabIds: [1, 2],
      tabsToGroup: [1, 2],
    };
    mockAnalyzeTabs.mockReturnValue(makePlan([intent]));

    const result = await diagnoseWindow(100);
    expect(result.ungroupedThatShouldBeGrouped).toEqual([1, 2]);
    expect(result.duplicateGroups).toHaveLength(0);
  });

  it('detects misnamed groups', async () => {
    const tabs = [
      makeTab({ id: 1, groupId: 10, url: 'https://github.com/page' }),
    ];
    mockQueryTabs.mockResolvedValue(tabs);
    mockQueryGroups.mockResolvedValue([
      { id: 10, title: 'wrong-name', color: 'grey', collapsed: false, windowId: 100 },
    ]);
    mockLoadCustomLabels.mockResolvedValue({
      'github.com': { label: 'GitHub', locked: false },
    });
    mockAnalyzeTabs.mockReturnValue(makePlan());

    const result = await diagnoseWindow(100);
    expect(result.misnamedGroups).toHaveLength(1);
    expect(result.misnamedGroups[0].currentTitle).toBe('wrong-name');
    expect(result.misnamedGroups[0].expectedTitle).toBe('GitHub');
  });

  it('detects duplicate groups for same domain', async () => {
    const tabs = [
      makeTab({ id: 1, groupId: 10, url: 'https://example.com/a' }),
      makeTab({ id: 2, groupId: 20, url: 'https://example.com/b' }),
    ];
    mockQueryTabs.mockResolvedValue(tabs);
    mockQueryGroups.mockResolvedValue([
      { id: 10, title: 'example.com', color: 'grey', collapsed: false, windowId: 100 },
      { id: 20, title: 'example.com', color: 'grey', collapsed: false, windowId: 100 },
    ]);
    mockAnalyzeTabs.mockReturnValue(makePlan());

    const result = await diagnoseWindow(100);
    expect(result.duplicateGroups).toHaveLength(1);
    expect(result.duplicateGroups[0].domainKey).toBe('example.com');
    expect(result.duplicateGroups[0].groupIds).toEqual([10, 20]);
  });

  it('reports clean window when no issues', async () => {
    const tabs = [makeTab({ id: 1, groupId: 10 })];
    mockQueryTabs.mockResolvedValue(tabs);
    mockQueryGroups.mockResolvedValue([
      { id: 10, title: 'example.com', color: 'grey', collapsed: false, windowId: 100 },
    ]);
    mockAnalyzeTabs.mockReturnValue(makePlan());

    const result = await diagnoseWindow(100);
    expect(result.ungroupedThatShouldBeGrouped).toHaveLength(0);
    expect(result.misnamedGroups).toHaveLength(0);
    expect(result.duplicateGroups).toHaveLength(0);
  });
});

describe('repairWindow', () => {
  it('runs grouping and restores labels', async () => {
    const tabs = [
      makeTab({ id: 1, groupId: -1 }),
      makeTab({ id: 2, groupId: -1 }),
    ];
    mockQueryTabs.mockResolvedValue(tabs);
    mockQueryGroups.mockResolvedValue([
      { id: 10, title: 'example.com', color: 'grey', collapsed: false, windowId: 100 },
    ]);
    const intent: TabGroupIntent = {
      windowId: 100,
      domainKey: 'example.com',
      title: 'example.com',
      tabIds: [1, 2],
      tabsToGroup: [1, 2],
    };
    mockAnalyzeTabs.mockReturnValue(makePlan([intent]));
    mockApplyGroupingPlan.mockResolvedValue(undefined);
    mockResolveLabelsForRestore.mockResolvedValue(new Map([[10, 'Example']]));

    const report = await repairWindow(100, 'manual');

    expect(mockApplyGroupingPlan).toHaveBeenCalledOnce();
    expect(mockMarkExtensionRename).toHaveBeenCalledWith(10);
    expect(mockUpdateGroupTitle).toHaveBeenCalledWith(10, 'Example');
    expect(report.trigger).toBe('manual');
    expect(report.windowId).toBe(100);
    expect(report.tabCount).toBe(2);
    expect(report.groupsRestored).toBe(1);
    expect(report.labelsRestored).toBe(1);
    expect(mockDbAdd).toHaveBeenCalledOnce();
  });

  it('logs a restore event to the database', async () => {
    mockQueryTabs.mockResolvedValue([makeTab()]);
    mockQueryGroups.mockResolvedValue([]);
    mockAnalyzeTabs.mockReturnValue(makePlan());
    mockApplyGroupingPlan.mockResolvedValue(undefined);
    mockResolveLabelsForRestore.mockResolvedValue(new Map());

    await repairWindow(100, 'restart');

    expect(mockDbAdd).toHaveBeenCalledOnce();
    const event = mockDbAdd.mock.calls[0][0] as Record<string, unknown>;
    expect(event).toMatchObject({
      windowId: 100,
      trigger: 'restart',
    });
  });
});

describe('repairAllWindows', () => {
  it('repairs every window', async () => {
    // First call: get all tabs across windows
    mockQueryTabs
      .mockResolvedValueOnce([
        makeTab({ id: 1, windowId: 100 }),
        makeTab({ id: 2, windowId: 200 }),
      ])
      // Subsequent calls for each window
      .mockResolvedValueOnce([makeTab({ id: 1, windowId: 100 })])
      .mockResolvedValueOnce([makeTab({ id: 2, windowId: 200 })]);

    mockQueryGroups.mockResolvedValue([]);
    mockAnalyzeTabs.mockReturnValue(makePlan());
    mockApplyGroupingPlan.mockResolvedValue(undefined);
    mockResolveLabelsForRestore.mockResolvedValue(new Map());

    const reports = await repairAllWindows('restart');
    expect(reports).toHaveLength(2);
    expect(reports.map((r) => r.windowId).sort()).toEqual([100, 200]);
  });
});

describe('startupRestore', () => {
  it('calls repairAllWindows with restart trigger', async () => {
    mockQueryTabs.mockResolvedValue([]);
    const reports = await startupRestore();
    expect(reports).toEqual([]);
  });
});

describe('getRestoreHistory', () => {
  it('returns empty array when no events', async () => {
    const history = await getRestoreHistory();
    expect(history).toEqual([]);
  });
});

describe('clearRestoreHistory', () => {
  it('does not throw', async () => {
    await expect(clearRestoreHistory()).resolves.not.toThrow();
  });
});
