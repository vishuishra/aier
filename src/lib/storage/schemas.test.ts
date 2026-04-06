import { describe, expect, it } from 'vitest';

import {
  CustomLabelSchema,
  CustomLabelsMapSchema,
  DomainRuleSchema,
  DomainRulesListSchema,
  ProtectedDomainsSchema,
  SettingsSchema,
} from './schemas';

describe('SettingsSchema', () => {
  it('provides defaults for empty input', () => {
    const settings = SettingsSchema.parse({});
    expect(settings).toEqual({
      groupingMode: 'etld+1',
      skipPinnedTabs: true,
      minTabsPerGroup: 2,
      reconcileIntervalMinutes: 1,
    });
  });

  it('accepts valid overrides', () => {
    const settings = SettingsSchema.parse({
      groupingMode: 'exact-subdomain',
      skipPinnedTabs: false,
      minTabsPerGroup: 3,
      reconcileIntervalMinutes: 5,
    });
    expect(settings.groupingMode).toBe('exact-subdomain');
    expect(settings.skipPinnedTabs).toBe(false);
    expect(settings.minTabsPerGroup).toBe(3);
  });

  it('rejects invalid grouping mode', () => {
    expect(() => SettingsSchema.parse({ groupingMode: 'invalid' })).toThrow();
  });

  it('rejects minTabsPerGroup below 2', () => {
    expect(() => SettingsSchema.parse({ minTabsPerGroup: 1 })).toThrow();
  });
});

describe('CustomLabelSchema', () => {
  it('parses a valid label with defaults', () => {
    const label = CustomLabelSchema.parse({ domainKey: 'github.com', label: 'Work' });
    expect(label.domainKey).toBe('github.com');
    expect(label.label).toBe('Work');
    expect(label.locked).toBe(false);
    expect(typeof label.updatedAt).toBe('number');
  });

  it('rejects empty domainKey', () => {
    expect(() => CustomLabelSchema.parse({ domainKey: '', label: 'X' })).toThrow();
  });

  it('rejects empty label', () => {
    expect(() => CustomLabelSchema.parse({ domainKey: 'a.com', label: '' })).toThrow();
  });
});

describe('CustomLabelsMapSchema', () => {
  it('parses a map of labels', () => {
    const map = CustomLabelsMapSchema.parse({
      'github.com': { domainKey: 'github.com', label: 'Code', locked: false, updatedAt: 100 },
    });
    expect(map['github.com'].label).toBe('Code');
  });

  it('accepts empty map', () => {
    expect(CustomLabelsMapSchema.parse({})).toEqual({});
  });
});

describe('DomainRuleSchema', () => {
  it('parses a minimal valid rule', () => {
    const rule = DomainRuleSchema.parse({ domainPattern: '*.google.com' });
    expect(rule.domainPattern).toBe('*.google.com');
    expect(rule.excluded).toBe(false);
    expect(rule.protectedFromCleanup).toBe(false);
    expect(rule.priority).toBe(0);
  });

  it('parses a fully specified rule', () => {
    const rule = DomainRuleSchema.parse({
      domainPattern: 'github.com',
      customLabel: 'Work',
      groupingMode: 'exact-subdomain',
      excluded: true,
      protectedFromCleanup: true,
      priority: 10,
    });
    expect(rule.customLabel).toBe('Work');
    expect(rule.priority).toBe(10);
  });

  it('rejects empty domainPattern', () => {
    expect(() => DomainRuleSchema.parse({ domainPattern: '' })).toThrow();
  });
});

describe('DomainRulesListSchema', () => {
  it('accepts array of rules', () => {
    const rules = DomainRulesListSchema.parse([
      { domainPattern: 'a.com' },
      { domainPattern: 'b.com', excluded: true },
    ]);
    expect(rules).toHaveLength(2);
  });

  it('accepts empty array', () => {
    expect(DomainRulesListSchema.parse([])).toEqual([]);
  });
});

describe('ProtectedDomainsSchema', () => {
  it('accepts list of domain strings', () => {
    const list = ProtectedDomainsSchema.parse(['github.com', 'google.com']);
    expect(list).toEqual(['github.com', 'google.com']);
  });

  it('rejects empty string entries', () => {
    expect(() => ProtectedDomainsSchema.parse([''])).toThrow();
  });
});
