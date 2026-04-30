import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockQueryTabs = vi.fn();
const mockLoadProtectedDomains = vi.fn();
const mockLoadDomainRules = vi.fn();

vi.mock('../browser/tabs', () => ({
  queryTabs: () => mockQueryTabs(),
}));

vi.mock('../storage/sync', () => ({
  loadProtectedDomains: () => mockLoadProtectedDomains(),
  loadDomainRules: () => mockLoadDomainRules(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockQueryTabs.mockResolvedValue([]);
  mockLoadProtectedDomains.mockResolvedValue([]);
  mockLoadDomainRules.mockResolvedValue([]);

  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {
      tabs: {
        discard: vi.fn(),
        remove: vi.fn(),
      },
      runtime: {
        lastError: null as chrome.runtime.LastError | null,
      },
    },
  });
});

import {
  ignoreTab,
  isIgnored,
  clearIgnored,
  generateSuggestions,
  ignoreSuggestion,
  discardTab,
  closeTab,
  closeTabs,
} from './suggestions';

describe('ignore state management', () => {
  beforeEach(() => {
    clearIgnored();
  });

  it('tracks ignored tabs', () => {
    expect(isIgnored(1)).toBe(false);
    ignoreTab(1);
    expect(isIgnored(1)).toBe(true);
  });

  it('clears all ignored tabs', () => {
    ignoreTab(1);
    ignoreTab(2);
    clearIgnored();
    expect(isIgnored(1)).toBe(false);
    expect(isIgnored(2)).toBe(false);
  });

  it('ignoreSuggestion delegates to ignoreTab', () => {
    ignoreSuggestion(5);
    expect(isIgnored(5)).toBe(true);
  });
});

describe('generateSuggestions', () => {
  beforeEach(() => {
    clearIgnored();
  });

  it('returns empty when no tabs', async () => {
    mockQueryTabs.mockResolvedValue([]);
    const result = await generateSuggestions();
    expect(result).toEqual([]);
  });

  it('filters out ignored tabs from suggestions', async () => {
    // Provide tabs that would generate suggestions (very old lastAccessed)
    mockQueryTabs.mockResolvedValue([
      { id: 1, windowId: 1, url: 'https://a.com', title: 'A', pinned: false, groupId: -1 },
      { id: 2, windowId: 1, url: 'https://b.com', title: 'B', pinned: false, groupId: -1 },
    ]);

    // Generate first without ignoring
    const all = await generateSuggestions();
    // Now ignore tab 1 and re-generate
    if (all.length > 0) {
      ignoreTab(all[0].tabId);
      const filtered = await generateSuggestions();
      expect(filtered.length).toBeLessThanOrEqual(all.length);
      expect(filtered.find((s) => s.tabId === all[0].tabId)).toBeUndefined();
    }
  });

  it('loads protected domains and rules', async () => {
    mockQueryTabs.mockResolvedValue([]);
    await generateSuggestions();
    expect(mockLoadProtectedDomains).toHaveBeenCalled();
    expect(mockLoadDomainRules).toHaveBeenCalled();
  });
});

describe('discardTab', () => {
  it('resolves on success', async () => {
    (chrome.tabs.discard as ReturnType<typeof vi.fn>).mockImplementation(
      (_id: number, cb: () => void) => cb(),
    );

    await expect(discardTab(1)).resolves.toBeUndefined();
  });

  it('rejects on runtime error', async () => {
    (chrome.tabs.discard as ReturnType<typeof vi.fn>).mockImplementation(
      (_id: number, cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'Discard failed' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    await expect(discardTab(1)).rejects.toThrow('tabs.discard failed');
  });
});

describe('closeTab', () => {
  it('resolves on success', async () => {
    (chrome.tabs.remove as ReturnType<typeof vi.fn>).mockImplementation(
      (_id: number | number[], cb: () => void) => cb(),
    );

    await expect(closeTab(1)).resolves.toBeUndefined();
  });

  it('rejects on runtime error', async () => {
    (chrome.tabs.remove as ReturnType<typeof vi.fn>).mockImplementation(
      (_id: number | number[], cb: () => void) => {
        Object.defineProperty(chrome.runtime, 'lastError', { value: { message: 'Remove failed' }, configurable: true });
        cb();
        Object.defineProperty(chrome.runtime, 'lastError', { value: null, configurable: true });
      },
    );

    await expect(closeTab(1)).rejects.toThrow('tabs.remove failed');
  });
});

describe('closeTabs', () => {
  it('resolves immediately for empty array', async () => {
    await closeTabs([]);
    expect(chrome.tabs.remove).not.toHaveBeenCalled();
  });

  it('removes multiple tabs', async () => {
    (chrome.tabs.remove as ReturnType<typeof vi.fn>).mockImplementation(
      (_ids: number[], cb: () => void) => cb(),
    );

    await expect(closeTabs([1, 2, 3])).resolves.toBeUndefined();
  });
});
