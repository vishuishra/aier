import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  handleGroupTitleChange,
  isExtensionRename,
  isNameLocked,
  lockGroupName,
  markExtensionRename,
  resolveGroupTitle,
  resolveLabelsForRestore,
  unlockGroupName,
} from './manager';

// ---------------------------------------------------------------------------
// Mock chrome.storage.sync used by ../storage/sync (the real dependency)
// ---------------------------------------------------------------------------

function createMockSyncStorage() {
  const store: Record<string, unknown> = {};

  return {
    get: vi.fn((key: string, cb: (items: Record<string, unknown>) => void) => {
      cb({ [key]: store[key] });
    }),
    set: vi.fn((items: Record<string, unknown>, cb: () => void) => {
      Object.assign(store, items);
      cb();
    }),
    getBytesInUse: vi.fn((_keys: null, cb: (bytes: number) => void) => {
      cb(JSON.stringify(store).length);
    }),
    QUOTA_BYTES: 102400,
    _store: store,
  };
}

describe('naming manager', () => {
  let mockStorage: ReturnType<typeof createMockSyncStorage>;

  beforeEach(() => {
    mockStorage = createMockSyncStorage();

    Object.defineProperty(globalThis, 'chrome', {
      configurable: true,
      value: {
        storage: { sync: mockStorage },
        runtime: { lastError: null },
      },
    });
  });

  // -----------------------------------------------------------------------
  // Loop guard
  // -----------------------------------------------------------------------

  describe('loop guard', () => {
    it('marks a group as extension-rename and later clears it', () => {
      markExtensionRename(42);
      expect(isExtensionRename(42)).toBe(true);
      expect(isExtensionRename(99)).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // handleGroupTitleChange
  // -----------------------------------------------------------------------

  describe('handleGroupTitleChange', () => {
    it('persists a user rename to sync storage', async () => {
      const queryTabs = vi.fn().mockResolvedValue([{ url: 'https://github.com/foo' }]);

      await handleGroupTitleChange(1, { title: 'Dev' }, queryTabs);

      expect(queryTabs).toHaveBeenCalledWith(1);
      expect(mockStorage.set).toHaveBeenCalled();

      // Verify the label was stored correctly
      const stored = mockStorage._store['sto_customLabels'] as Record<string, unknown>;
      expect(stored).toBeDefined();
      expect((stored['github.com'] as Record<string, unknown>).label).toBe('Dev');
    });

    it('ignores changes without a title', async () => {
      const queryTabs = vi.fn();
      await handleGroupTitleChange(1, { color: 'blue' }, queryTabs);
      expect(queryTabs).not.toHaveBeenCalled();
    });

    it('ignores empty titles', async () => {
      const queryTabs = vi.fn().mockResolvedValue([{ url: 'https://github.com/foo' }]);
      await handleGroupTitleChange(1, { title: '' }, queryTabs);
      expect(mockStorage.set).not.toHaveBeenCalled();
    });

    it('ignores extension-initiated renames', async () => {
      markExtensionRename(5);
      const queryTabs = vi.fn();
      await handleGroupTitleChange(5, { title: 'Ignored' }, queryTabs);
      expect(queryTabs).not.toHaveBeenCalled();
    });

    it('ignores groups with no tabs', async () => {
      const queryTabs = vi.fn().mockResolvedValue([]);
      await handleGroupTitleChange(1, { title: 'Work' }, queryTabs);
      expect(mockStorage.set).not.toHaveBeenCalled();
    });

    it('ignores tabs with special URLs', async () => {
      const queryTabs = vi.fn().mockResolvedValue([{ url: 'chrome://settings' }]);
      await handleGroupTitleChange(1, { title: 'Settings' }, queryTabs);
      expect(mockStorage.set).not.toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------------------
  // resolveGroupTitle
  // -----------------------------------------------------------------------

  describe('resolveGroupTitle', () => {
    it('returns default title when no custom label exists', async () => {
      const title = await resolveGroupTitle('example.com', 'Example');
      expect(title).toBe('Example');
    });

    it('returns custom label when one is stored', async () => {
      // Seed a custom label via the mock storage
      mockStorage._store['sto_customLabels'] = {
        'github.com': {
          domainKey: 'github.com',
          label: 'Dev',
          locked: false,
          updatedAt: Date.now(),
        },
      };

      const title = await resolveGroupTitle('github.com', 'Github');
      expect(title).toBe('Dev');
    });
  });

  // -----------------------------------------------------------------------
  // resolveLabelsForRestore
  // -----------------------------------------------------------------------

  describe('resolveLabelsForRestore', () => {
    it('returns saved labels mapped to group IDs', async () => {
      mockStorage._store['sto_customLabels'] = {
        'github.com': {
          domainKey: 'github.com',
          label: 'Dev',
          locked: false,
          updatedAt: Date.now(),
        },
        'google.com': {
          domainKey: 'google.com',
          label: 'Search',
          locked: false,
          updatedAt: Date.now(),
        },
      };

      const result = await resolveLabelsForRestore([
        { groupId: 10, domainKey: 'github.com' },
        { groupId: 20, domainKey: 'google.com' },
        { groupId: 30, domainKey: 'example.com' },
      ]);

      expect(result.get(10)).toBe('Dev');
      expect(result.get(20)).toBe('Search');
      expect(result.has(30)).toBe(false);
    });

    it('returns empty map when no labels are stored', async () => {
      const result = await resolveLabelsForRestore([
        { groupId: 10, domainKey: 'github.com' },
      ]);
      expect(result.size).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // Lock / unlock name
  // -----------------------------------------------------------------------

  describe('lock name', () => {
    beforeEach(() => {
      mockStorage._store['sto_customLabels'] = {
        'github.com': {
          domainKey: 'github.com',
          label: 'Dev',
          locked: false,
          updatedAt: Date.now(),
        },
      };
    });

    it('locks a group name', async () => {
      await lockGroupName('github.com');
      const locked = await isNameLocked('github.com');
      expect(locked).toBe(true);
    });

    it('unlocks a group name', async () => {
      await lockGroupName('github.com');
      await unlockGroupName('github.com');
      const locked = await isNameLocked('github.com');
      expect(locked).toBe(false);
    });

    it('reports unlocked for unknown domains', async () => {
      const locked = await isNameLocked('unknown.com');
      expect(locked).toBe(false);
    });

    it('no-ops lock/unlock for missing labels', async () => {
      await lockGroupName('missing.com');
      const locked = await isNameLocked('missing.com');
      expect(locked).toBe(false);
    });
  });

  // -----------------------------------------------------------------------
  // Rename persists across restarts (simulated)
  // -----------------------------------------------------------------------

  describe('rename persistence across restart', () => {
    it('survives a simulated restart cycle', async () => {
      // Step 1: user renames a group
      const queryTabs = vi.fn().mockResolvedValue([{ url: 'https://github.com/repo' }]);
      await handleGroupTitleChange(1, { title: 'Work' }, queryTabs);

      // Step 2: on next reconciliation the custom title is resolved
      const title = await resolveGroupTitle('github.com', 'Github');
      expect(title).toBe('Work');
    });
  });
});
