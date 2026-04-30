import { beforeEach, describe, expect, it, vi } from 'vitest';

import { applyGroupingPlan } from './apply';
import type { GroupingPlan, TabInput } from '../../types';

// ---------------------------------------------------------------------------
// Mock chrome.* APIs and naming manager
// ---------------------------------------------------------------------------

vi.mock('../browser/groups', () => ({
  updateGroupTitle: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../naming/manager', () => ({
  resolveGroupTitle: vi.fn((_domainKey: string, defaultTitle: string) =>
    Promise.resolve(defaultTitle),
  ),
  markExtensionRename: vi.fn(),
}));

// Track calls to groupTabs/ungroupTabs to verify correct behavior
let nextGroupId = 100;
const groupTabsCalls: Array<{ tabIds: number[]; groupId?: number }> = [];
const ungroupTabsCalls: number[][] = [];

vi.mock('../browser/tabs', () => ({
  groupTabs: vi.fn((tabIds: number[], groupId?: number) => {
    groupTabsCalls.push({ tabIds, groupId });
    if (groupId !== undefined) {
      return Promise.resolve(groupId);
    }
    const newId = nextGroupId++;
    return Promise.resolve(newId);
  }),
  ungroupTabs: vi.fn((tabIds: number[]) => {
    ungroupTabsCalls.push(tabIds);
    return Promise.resolve();
  }),
}));

describe('applyGroupingPlan', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    nextGroupId = 100;
    groupTabsCalls.length = 0;
    ungroupTabsCalls.length = 0;
  });

  it('does not let a domain-changed tab steal another domain group', async () => {
    // Scenario:
    // - tab1, tab2 are google.com in group 5
    // - tab3 navigated from google.com to medium.com, still carries groupId 5
    // - tab4 is medium.com, ungrouped
    // Without the fix, medium intent would steal group 5 from google
    const tabs: TabInput[] = [
      { id: 1, windowId: 1, url: 'https://www.google.com/search?q=a', groupId: 5 },
      { id: 2, windowId: 1, url: 'https://www.google.com/search?q=b', groupId: 5 },
      { id: 3, windowId: 1, url: 'https://medium.com/@user/article', groupId: 5 },
      { id: 4, windowId: 1, url: 'https://medium.com/@user/other', groupId: -1 },
    ];

    // Intents produced by analyzeTabs (sorted by domainKey):
    // google.com first, then medium.com
    const plan: GroupingPlan = {
      groupIntents: [
        {
          windowId: 1,
          domainKey: 'google.com' as string,
          title: 'Google',
          tabIds: [1, 2],
          tabsToGroup: [],
        },
        {
          windowId: 1,
          domainKey: 'medium.com' as string,
          title: 'Medium',
          tabIds: [3, 4],
          tabsToGroup: [4],
        },
      ],
      tabsToUngroup: [],
      skippedTabIds: [],
      analyzedTabCount: 4,
    };

    await applyGroupingPlan(plan, tabs);

    // Verify: google intent should use existing group 5
    // medium intent should NOT use group 5 -- it must create a new group
    const { updateGroupTitle } = await import('../browser/groups');
    const updateCalls = vi.mocked(updateGroupTitle).mock.calls;

    // First updateGroupTitle call: group 5 titled "Google"
    expect(updateCalls[0][0]).toBe(5);
    expect(updateCalls[0][1]).toBe('Google');

    // Second call: a NEW group (not 5) titled "Medium"
    expect(updateCalls[1][0]).not.toBe(5);
    expect(updateCalls[1][1]).toBe('Medium');
  });

  it('ungroups tabs before processing intents', async () => {
    const tabs: TabInput[] = [
      { id: 1, windowId: 1, url: 'https://www.google.com/search?q=a', groupId: 5 },
      { id: 2, windowId: 1, url: 'https://www.google.com/search?q=b', groupId: 5 },
      { id: 3, windowId: 1, url: 'https://medium.com/@user/article', groupId: 5 },
    ];

    const plan: GroupingPlan = {
      groupIntents: [
        {
          windowId: 1,
          domainKey: 'google.com' as string,
          title: 'Google',
          tabIds: [1, 2],
          tabsToGroup: [],
        },
      ],
      tabsToUngroup: [3],
      skippedTabIds: [],
      analyzedTabCount: 3,
    };

    await applyGroupingPlan(plan, tabs);

    // Tab 3 should be ungrouped
    expect(ungroupTabsCalls).toEqual([[3]]);

    // Google group should keep group 5 and title "Google"
    const { updateGroupTitle } = await import('../browser/groups');
    expect(vi.mocked(updateGroupTitle).mock.calls[0]).toEqual([5, 'Google']);
  });

  it('creates a new group when no existing group ID is available', async () => {
    const tabs: TabInput[] = [
      { id: 1, windowId: 1, url: 'https://github.com/repo1', groupId: -1 },
      { id: 2, windowId: 1, url: 'https://github.com/repo2', groupId: -1 },
    ];

    const plan: GroupingPlan = {
      groupIntents: [
        {
          windowId: 1,
          domainKey: 'github.com' as string,
          title: 'Github',
          tabIds: [1, 2],
          tabsToGroup: [1, 2],
        },
      ],
      tabsToUngroup: [],
      skippedTabIds: [],
      analyzedTabCount: 2,
    };

    await applyGroupingPlan(plan, tabs);

    // Should have called groupTabs to create a new group
    expect(groupTabsCalls.length).toBeGreaterThanOrEqual(1);
    expect(groupTabsCalls[0].tabIds).toEqual([1, 2]);
    expect(groupTabsCalls[0].groupId).toBeUndefined();
  });
});
