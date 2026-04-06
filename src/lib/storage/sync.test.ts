import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getCustomLabel,
  getStorageQuotaUsage,
  loadCustomLabels,
  loadDomainRules,
  loadProtectedDomains,
  loadSettings,
  migrateStorageIfNeeded,
  removeCustomLabel,
  saveCustomLabels,
  saveDomainRules,
  saveProtectedDomains,
  saveSettings,
  setCustomLabel,
} from './sync';
import { STORAGE_KEYS } from './schemas';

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

describe('sync storage wrapper', () => {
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

  it('loads default settings when storage is empty', async () => {
    const settings = await loadSettings();
    expect(settings.groupingMode).toBe('etld+1');
    expect(settings.skipPinnedTabs).toBe(true);
    expect(settings.minTabsPerGroup).toBe(2);
  });

  it('saves and loads settings', async () => {
    await saveSettings({
      groupingMode: 'exact-subdomain',
      skipPinnedTabs: false,
      minTabsPerGroup: 3,
      reconcileIntervalMinutes: 2,
    });

    const settings = await loadSettings();
    expect(settings.groupingMode).toBe('exact-subdomain');
    expect(settings.minTabsPerGroup).toBe(3);
  });

  it('saves and loads custom labels', async () => {
    await setCustomLabel('github.com', 'Work', true);
    const label = await getCustomLabel('github.com');
    expect(label).not.toBeNull();
    expect(label!.label).toBe('Work');
    expect(label!.locked).toBe(true);
  });

  it('removes a custom label', async () => {
    await setCustomLabel('github.com', 'Work');
    await removeCustomLabel('github.com');
    const label = await getCustomLabel('github.com');
    expect(label).toBeNull();
  });

  it('loads empty labels map when storage is empty', async () => {
    const labels = await loadCustomLabels();
    expect(labels).toEqual({});
  });

  it('saves and loads domain rules', async () => {
    await saveDomainRules([
      { domainPattern: '*.google.com', excluded: false, protectedFromCleanup: false, priority: 0 },
    ]);
    const rules = await loadDomainRules();
    expect(rules).toHaveLength(1);
    expect(rules[0].domainPattern).toBe('*.google.com');
  });

  it('saves and loads protected domains', async () => {
    await saveProtectedDomains(['github.com', 'google.com']);
    const domains = await loadProtectedDomains();
    expect(domains).toEqual(['github.com', 'google.com']);
  });

  it('reports storage quota usage', async () => {
    await saveSettings({
      groupingMode: 'etld+1',
      skipPinnedTabs: true,
      minTabsPerGroup: 2,
      reconcileIntervalMinutes: 1,
    });
    const usage = await getStorageQuotaUsage();
    expect(usage.bytesInUse).toBeGreaterThan(0);
    expect(usage.quota).toBe(102400);
  });

  it('migrates from version 0 to current', async () => {
    await migrateStorageIfNeeded();
    expect(mockStorage._store[STORAGE_KEYS.schemaVersion]).toBe(1);
  });

  it('skips migration when already at current version', async () => {
    mockStorage._store[STORAGE_KEYS.schemaVersion] = 1;
    await migrateStorageIfNeeded();
    expect(mockStorage.set).not.toHaveBeenCalled();
  });
});
