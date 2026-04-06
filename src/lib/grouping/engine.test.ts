import { describe, expect, it } from 'vitest';

import { analyzeTabs } from './engine';

describe('grouping engine', () => {
  it('groups 10 tabs across 3 domains', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'https://github.com', groupId: -1 },
      { id: 2, windowId: 1, url: 'https://gist.github.com', groupId: -1 },
      { id: 3, windowId: 1, url: 'https://docs.github.com', groupId: -1 },
      { id: 4, windowId: 1, url: 'https://google.com', groupId: -1 },
      { id: 5, windowId: 1, url: 'https://mail.google.com', groupId: -1 },
      { id: 6, windowId: 1, url: 'https://maps.google.com', groupId: -1 },
      { id: 7, windowId: 1, url: 'https://microsoft.com', groupId: -1 },
      { id: 8, windowId: 1, url: 'https://learn.microsoft.com', groupId: -1 },
      { id: 9, windowId: 1, url: 'https://azure.microsoft.com', groupId: -1 },
      { id: 10, windowId: 1, url: 'https://news.microsoft.com', groupId: -1 },
    ];

    const plan = analyzeTabs(tabs);
    expect(plan.groupIntents).toHaveLength(3);
    expect(plan.groupIntents.map((intent) => intent.domainKey)).toEqual([
      'github.com',
      'google.com',
      'microsoft.com',
    ]);
    expect(plan.groupIntents.map((intent) => intent.tabIds.length)).toEqual([3, 3, 4]);
    expect(plan.groupIntents.flatMap((intent) => intent.tabsToGroup)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(plan.tabsToUngroup).toEqual([]);
  });

  it('handles mixed pinned/unpinned tabs and skips pinned tabs by default', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'https://github.com', pinned: true, groupId: 10 },
      { id: 2, windowId: 1, url: 'https://docs.github.com', pinned: false, groupId: -1 },
      { id: 3, windowId: 1, url: 'https://gist.github.com', pinned: false, groupId: -1 },
      { id: 4, windowId: 1, url: 'https://google.com', pinned: true, groupId: -1 },
      { id: 5, windowId: 1, url: 'https://mail.google.com', pinned: false, groupId: -1 },
      { id: 6, windowId: 1, url: 'https://maps.google.com', pinned: false, groupId: -1 },
    ];

    const plan = analyzeTabs(tabs);
    expect(plan.skippedTabIds).toEqual([1, 4]);
    expect(plan.tabsToUngroup).toEqual([1]);
    expect(plan.groupIntents).toHaveLength(2);
    expect(plan.groupIntents.map((intent) => intent.domainKey)).toEqual(['github.com', 'google.com']);
  });

  it('skips tabs with invalid or special URLs', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'chrome://settings', groupId: 11 },
      { id: 2, windowId: 1, url: 'about:blank', groupId: -1 },
      { id: 3, windowId: 1, url: 'not-a-url', groupId: -1 },
      { id: 4, windowId: 1, url: 'https://example.com', groupId: -1 },
      { id: 5, windowId: 1, url: 'https://www.example.com', groupId: -1 },
    ];

    const plan = analyzeTabs(tabs);
    expect(plan.skippedTabIds).toEqual([1, 2, 3]);
    expect(plan.tabsToUngroup).toEqual([1]);
    expect(plan.groupIntents).toHaveLength(1);
    expect(plan.groupIntents[0].domainKey).toBe('example.com');
  });

  it('produces a complete grouping plan with regroup and ungroup actions', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'https://github.com', groupId: -1 },
      { id: 2, windowId: 1, url: 'https://gist.github.com', groupId: 20 },
      { id: 3, windowId: 1, url: 'https://mail.google.com', groupId: -1 },
      { id: 4, windowId: 1, url: 'https://calendar.google.com', groupId: -1 },
      { id: 5, windowId: 1, url: 'https://single-domain.example', groupId: 42 },
    ];

    const plan = analyzeTabs(tabs);
    expect(plan.groupIntents).toEqual([
      {
        windowId: 1,
        domainKey: 'github.com',
        title: 'Github',
        tabIds: [1, 2],
        tabsToGroup: [1],
      },
      {
        windowId: 1,
        domainKey: 'google.com',
        title: 'Google',
        tabIds: [3, 4],
        tabsToGroup: [3, 4],
      },
    ]);
    expect(plan.tabsToUngroup).toEqual([5]);
    expect(plan.analyzedTabCount).toBe(5);
  });

  it('is deterministic and has no side effects', () => {
    const tabs = [
      { id: 2, windowId: 1, url: 'https://mail.google.com', groupId: -1 },
      { id: 1, windowId: 1, url: 'https://google.com', groupId: -1 },
      { id: 3, windowId: 1, url: 'chrome://extensions', groupId: -1 },
    ];
    const original = JSON.parse(JSON.stringify(tabs));

    const planA = analyzeTabs(tabs);
    const planB = analyzeTabs(tabs);

    expect(planA).toEqual(planB);
    expect(tabs).toEqual(original);
  });
});
