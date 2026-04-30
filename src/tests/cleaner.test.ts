import { describe, it, expect } from 'vitest';
import { scoreTabs, formatReason, formatLastAccessed, type CleanerTabInput } from '../lib/cleaner/scorer';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.now();

function makeTab(overrides: Partial<CleanerTabInput> = {}): CleanerTabInput {
  return {
    id: 1,
    windowId: 1,
    url: 'https://example.com/page',
    title: 'Example',
    pinned: false,
    active: false,
    audible: false,
    groupId: -1,
    lastAccessed: NOW - 10 * ONE_DAY_MS, // 10 days ago by default
    createdAt: NOW - 30 * ONE_DAY_MS,
    ...overrides,
  };
}

describe('scoreTabs', () => {
  it('scores an inactive tab above threshold', () => {
    const tabs = [makeTab({ id: 1, lastAccessed: NOW - 10 * ONE_DAY_MS })];
    const results = scoreTabs(tabs, NOW, [], []);
    expect(results).toHaveLength(1);
    expect(results[0].tabId).toBe(1);
    expect(results[0].score).toBeGreaterThan(0);
    expect(results[0].reasons).toContain('inactive');
  });

  it('does not suggest tabs below inactive threshold', () => {
    const tabs = [makeTab({ id: 1, lastAccessed: NOW - 1 * ONE_DAY_MS })];
    const results = scoreTabs(tabs, NOW, [], []);
    expect(results).toHaveLength(0);
  });

  it('never suggests pinned tabs', () => {
    const tabs = [makeTab({ id: 1, pinned: true })];
    const results = scoreTabs(tabs, NOW, [], []);
    expect(results).toHaveLength(0);
  });

  it('never suggests active tabs', () => {
    const tabs = [makeTab({ id: 1, active: true })];
    const results = scoreTabs(tabs, NOW, [], []);
    expect(results).toHaveLength(0);
  });

  it('never suggests audible tabs', () => {
    const tabs = [makeTab({ id: 1, audible: true })];
    const results = scoreTabs(tabs, NOW, [], []);
    expect(results).toHaveLength(0);
  });

  it('boosts score for duplicate URLs', () => {
    const tabs = [
      makeTab({ id: 1, url: 'https://example.com/dup', lastAccessed: NOW - 10 * ONE_DAY_MS }),
      makeTab({ id: 2, url: 'https://example.com/dup', lastAccessed: NOW - 10 * ONE_DAY_MS }),
    ];
    const results = scoreTabs(tabs, NOW, [], []);
    expect(results).toHaveLength(2);
    for (const r of results) {
      expect(r.reasons).toContain('inactive_and_duplicate');
    }
    // Each should have the duplicate boost added
    expect(results[0].score).toBeGreaterThan(10);
  });

  it('detects pure duplicates even if not inactive enough', () => {
    // Tabs that are recent but duplicate
    const tabs = [
      makeTab({ id: 1, url: 'https://example.com/dup', lastAccessed: NOW - 1 * ONE_DAY_MS }),
      makeTab({ id: 2, url: 'https://example.com/dup', lastAccessed: NOW - 1 * ONE_DAY_MS }),
    ];
    const results = scoreTabs(tabs, NOW, [], []);
    expect(results).toHaveLength(2);
    for (const r of results) {
      expect(r.reasons).toContain('duplicate');
    }
  });

  it('skips protected domains', () => {
    const tabs = [makeTab({ id: 1, url: 'https://github.com/test' })];
    const results = scoreTabs(tabs, NOW, ['github.com'], []);
    expect(results).toHaveLength(0);
  });

  it('skips domains protected via rules', () => {
    const tabs = [makeTab({ id: 1, url: 'https://github.com/test' })];
    const rules = [{
      domainPattern: 'github.com',
      protectedFromCleanup: true,
      excluded: false,
      priority: 0,
    }];
    const results = scoreTabs(tabs, NOW, [], rules);
    expect(results).toHaveLength(0);
  });

  it('reduces score for recently created tabs', () => {
    const tabs = [
      makeTab({ id: 1, lastAccessed: NOW - 8 * ONE_DAY_MS, createdAt: NOW - 30 * 60 * 1000 }), // created 30 min ago
      makeTab({ id: 2, lastAccessed: NOW - 8 * ONE_DAY_MS, createdAt: NOW - 30 * ONE_DAY_MS }), // created 30 days ago
    ];
    const results = scoreTabs(tabs, NOW, [], []);
    const recent = results.find((r) => r.tabId === 1);
    const old = results.find((r) => r.tabId === 2);
    // Recent one may be filtered out or have lower score
    if (recent && old) {
      expect(recent.score).toBeLessThan(old.score);
    }
  });

  it('sorts results by score descending', () => {
    const tabs = [
      makeTab({ id: 1, lastAccessed: NOW - 8 * ONE_DAY_MS }),
      makeTab({ id: 2, lastAccessed: NOW - 20 * ONE_DAY_MS }),
      makeTab({ id: 3, lastAccessed: NOW - 14 * ONE_DAY_MS }),
    ];
    const results = scoreTabs(tabs, NOW, [], []);
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
    }
  });

  it('respects custom options', () => {
    // Tab inactive for 2 days, with threshold lowered to 1 day
    const tabs = [makeTab({ id: 1, lastAccessed: NOW - 2 * ONE_DAY_MS })];
    const results = scoreTabs(tabs, NOW, [], [], { inactiveThresholdMs: ONE_DAY_MS, minimumScore: 0 });
    expect(results).toHaveLength(1);
  });
});

describe('formatReason', () => {
  it('formats known reasons', () => {
    expect(formatReason('inactive')).toBe('Inactive 7+ days');
    expect(formatReason('duplicate')).toBe('Duplicate tab');
    expect(formatReason('inactive_and_duplicate')).toBe('Inactive + duplicate');
  });
});

describe('formatLastAccessed', () => {
  it('says Today for recent access', () => {
    expect(formatLastAccessed(NOW - 1000, NOW)).toBe('Today');
  });

  it('says 1 day ago', () => {
    expect(formatLastAccessed(NOW - ONE_DAY_MS - 1000, NOW)).toBe('1 day ago');
  });

  it('says N days ago', () => {
    expect(formatLastAccessed(NOW - 5 * ONE_DAY_MS, NOW)).toBe('5 days ago');
  });
});
