import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  domainMatchesPattern,
  resolveRule,
  resolveEffectForDomain,
  addRule,
  getRules,
  updateRule,
  removeRule,
} from './engine';
import type { DomainRule, DomainRulesList } from '../storage/schemas';

// ---------------------------------------------------------------------------
// Pattern matching
// ---------------------------------------------------------------------------

describe('domainMatchesPattern', () => {
  it('matches exact domain', () => {
    expect(domainMatchesPattern('github.com', 'github.com')).toBe(true);
    expect(domainMatchesPattern('github.com', 'gitlab.com')).toBe(false);
  });

  it('matches wildcard patterns', () => {
    expect(domainMatchesPattern('mail.google.com', '*.google.com')).toBe(true);
    expect(domainMatchesPattern('google.com', '*.google.com')).toBe(true);
    expect(domainMatchesPattern('notgoogle.com', '*.google.com')).toBe(false);
    expect(domainMatchesPattern('evil.google.com.attacker.com', '*.google.com')).toBe(false);
  });

  it('matches regex patterns', () => {
    expect(domainMatchesPattern('docs.google.com', '/^(docs|drive)\\.google\\.com$/')).toBe(true);
    expect(domainMatchesPattern('drive.google.com', '/^(docs|drive)\\.google\\.com$/')).toBe(true);
    expect(domainMatchesPattern('mail.google.com', '/^(docs|drive)\\.google\\.com$/')).toBe(false);
  });

  it('handles invalid regex gracefully', () => {
    expect(domainMatchesPattern('test.com', '/[invalid/')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Rule resolution (priority + last-wins)
// ---------------------------------------------------------------------------

describe('resolveRule', () => {
  const rules: DomainRulesList = [
    { domainPattern: '*.google.com', customLabel: 'Google', excluded: false, protectedFromCleanup: false, priority: 0 },
    { domainPattern: 'github.com', customLabel: 'Dev', excluded: false, protectedFromCleanup: false, priority: 0 },
    { domainPattern: 'github.com', customLabel: 'Code', excluded: false, protectedFromCleanup: false, priority: 10 },
  ];

  it('returns null for unmatched domains', () => {
    expect(resolveRule('unknown.com', rules)).toBeNull();
  });

  it('returns the matching rule', () => {
    const result = resolveRule('mail.google.com', rules);
    expect(result).not.toBeNull();
    expect(result!.rule.customLabel).toBe('Google');
  });

  it('picks higher priority when multiple rules match', () => {
    const result = resolveRule('github.com', rules);
    expect(result).not.toBeNull();
    expect(result!.rule.customLabel).toBe('Code');
    expect(result!.rule.priority).toBe(10);
  });

  it('picks last rule when priorities are equal', () => {
    const equalRules: DomainRulesList = [
      { domainPattern: 'github.com', customLabel: 'First', excluded: false, protectedFromCleanup: false, priority: 0 },
      { domainPattern: 'github.com', customLabel: 'Second', excluded: false, protectedFromCleanup: false, priority: 0 },
    ];
    const result = resolveRule('github.com', equalRules);
    expect(result!.rule.customLabel).toBe('Second');
    expect(result!.index).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Effect resolution
// ---------------------------------------------------------------------------

describe('resolveEffectForDomain', () => {
  it('returns defaults when no rule matches', () => {
    const effect = resolveEffectForDomain('unknown.com', []);
    expect(effect.excluded).toBe(false);
    expect(effect.customLabel).toBeUndefined();
    expect(effect.groupingMode).toBeUndefined();
    expect(effect.protectedFromCleanup).toBe(false);
  });

  it('returns exclusion flag from matching rule', () => {
    const rules: DomainRulesList = [
      { domainPattern: 'ads.example.com', excluded: true, protectedFromCleanup: false, priority: 0 },
    ];
    const effect = resolveEffectForDomain('ads.example.com', rules);
    expect(effect.excluded).toBe(true);
  });

  it('returns custom label from matching rule', () => {
    const rules: DomainRulesList = [
      { domainPattern: 'github.com', customLabel: 'Dev', excluded: false, protectedFromCleanup: false, priority: 0 },
    ];
    const effect = resolveEffectForDomain('github.com', rules);
    expect(effect.customLabel).toBe('Dev');
  });

  it('returns grouping mode override', () => {
    const rules: DomainRulesList = [
      { domainPattern: 'google.com', groupingMode: 'exact-subdomain', excluded: false, protectedFromCleanup: false, priority: 0 },
    ];
    const effect = resolveEffectForDomain('google.com', rules);
    expect(effect.groupingMode).toBe('exact-subdomain');
  });

  it('returns protected-from-cleanup flag', () => {
    const rules: DomainRulesList = [
      { domainPattern: 'important.com', excluded: false, protectedFromCleanup: true, priority: 0 },
    ];
    const effect = resolveEffectForDomain('important.com', rules);
    expect(effect.protectedFromCleanup).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Integration with grouping engine
// ---------------------------------------------------------------------------

import { analyzeTabs } from '../grouping/engine';

describe('rules integration with grouping engine', () => {
  it('excludes domains with exclusion rule', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'https://github.com/a', groupId: -1 },
      { id: 2, windowId: 1, url: 'https://github.com/b', groupId: -1 },
      { id: 3, windowId: 1, url: 'https://ads.example.com/a', groupId: -1 },
      { id: 4, windowId: 1, url: 'https://ads.example.com/b', groupId: -1 },
    ];
    const rules: DomainRulesList = [
      { domainPattern: 'ads.example.com', excluded: true, protectedFromCleanup: false, priority: 0 },
    ];

    const plan = analyzeTabs(tabs, { domainRules: rules });
    expect(plan.groupIntents).toHaveLength(1);
    expect(plan.groupIntents[0].domainKey).toBe('github.com');
    expect(plan.skippedTabIds).toContain(3);
    expect(plan.skippedTabIds).toContain(4);
  });

  it('applies custom label from rule to intent title', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'https://github.com/a', groupId: -1 },
      { id: 2, windowId: 1, url: 'https://github.com/b', groupId: -1 },
    ];
    const rules: DomainRulesList = [
      { domainPattern: 'github.com', customLabel: 'Dev', excluded: false, protectedFromCleanup: false, priority: 0 },
    ];

    const plan = analyzeTabs(tabs, { domainRules: rules });
    expect(plan.groupIntents).toHaveLength(1);
    expect(plan.groupIntents[0].title).toBe('Dev');
    expect(plan.groupIntents[0].ruleCustomLabel).toBe('Dev');
  });

  it('excluded tabs are ungrouped if they were previously grouped', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'https://ads.example.com/a', groupId: 5 },
      { id: 2, windowId: 1, url: 'https://ads.example.com/b', groupId: 5 },
    ];
    const rules: DomainRulesList = [
      { domainPattern: 'ads.example.com', excluded: true, protectedFromCleanup: false, priority: 0 },
    ];

    const plan = analyzeTabs(tabs, { domainRules: rules });
    expect(plan.groupIntents).toHaveLength(0);
    expect(plan.tabsToUngroup).toContain(1);
    expect(plan.tabsToUngroup).toContain(2);
  });

  it('wildcard rule applies across subdomains', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'https://mail.google.com/inbox', groupId: -1 },
      { id: 2, windowId: 1, url: 'https://docs.google.com/doc', groupId: -1 },
      { id: 3, windowId: 1, url: 'https://google.com/', groupId: -1 },
    ];
    const rules: DomainRulesList = [
      { domainPattern: '*.google.com', customLabel: 'Google Suite', excluded: false, protectedFromCleanup: false, priority: 0 },
    ];

    // In etld+1 mode all google.com subdomains merge to google.com
    const plan = analyzeTabs(tabs, { domainRules: rules });
    expect(plan.groupIntents).toHaveLength(1);
    expect(plan.groupIntents[0].title).toBe('Google Suite');
    expect(plan.groupIntents[0].ruleCustomLabel).toBe('Google Suite');
  });

  it('rule without custom label keeps auto-generated title', () => {
    const tabs = [
      { id: 1, windowId: 1, url: 'https://github.com/a', groupId: -1 },
      { id: 2, windowId: 1, url: 'https://github.com/b', groupId: -1 },
    ];
    const rules: DomainRulesList = [
      { domainPattern: 'github.com', protectedFromCleanup: true, excluded: false, priority: 0 },
    ];

    const plan = analyzeTabs(tabs, { domainRules: rules });
    expect(plan.groupIntents[0].title).toBe('Github');
    expect(plan.groupIntents[0].ruleCustomLabel).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// CRUD operations (mocked storage)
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

describe('CRUD operations', () => {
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

  it('adds a rule and persists it', async () => {
    const rule: DomainRule = {
      domainPattern: 'github.com',
      customLabel: 'Dev',
      excluded: false,
      protectedFromCleanup: false,
      priority: 0,
    };

    const rules = await addRule(rule);
    expect(rules).toHaveLength(1);
    expect(rules[0].customLabel).toBe('Dev');

    const loaded = await getRules();
    expect(loaded).toHaveLength(1);
  });

  it('updates a rule at a given index', async () => {
    await addRule({ domainPattern: 'a.com', excluded: false, protectedFromCleanup: false, priority: 0 });
    await addRule({ domainPattern: 'b.com', excluded: false, protectedFromCleanup: false, priority: 0 });

    await updateRule(1, { domainPattern: 'b.com', customLabel: 'Updated', excluded: false, protectedFromCleanup: false, priority: 5 });

    const loaded = await getRules();
    expect(loaded[1].customLabel).toBe('Updated');
    expect(loaded[1].priority).toBe(5);
  });

  it('removes a rule at a given index', async () => {
    await addRule({ domainPattern: 'a.com', excluded: false, protectedFromCleanup: false, priority: 0 });
    await addRule({ domainPattern: 'b.com', excluded: false, protectedFromCleanup: false, priority: 0 });

    await removeRule(0);

    const loaded = await getRules();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].domainPattern).toBe('b.com');
  });

  it('throws on out-of-bounds update', async () => {
    await expect(
      updateRule(5, { domainPattern: 'a.com', excluded: false, protectedFromCleanup: false, priority: 0 }),
    ).rejects.toThrow('out of bounds');
  });

  it('throws on out-of-bounds remove', async () => {
    await expect(removeRule(0)).rejects.toThrow('out of bounds');
  });
});
