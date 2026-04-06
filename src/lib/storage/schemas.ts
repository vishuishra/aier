import { z } from 'zod';

export const GroupingModeSchema = z.enum(['etld+1', 'exact-subdomain']);

export const SettingsSchema = z.object({
  groupingMode: GroupingModeSchema.default('etld+1'),
  skipPinnedTabs: z.boolean().default(true),
  minTabsPerGroup: z.number().int().min(2).default(2),
  reconcileIntervalMinutes: z.number().min(0.5).default(1),
});

export type Settings = z.infer<typeof SettingsSchema>;

export const CustomLabelSchema = z.object({
  domainKey: z.string().min(1),
  label: z.string().min(1),
  locked: z.boolean().default(false),
  updatedAt: z.number().default(() => Date.now()),
});

export type CustomLabel = z.infer<typeof CustomLabelSchema>;

export const CustomLabelsMapSchema = z.record(z.string(), CustomLabelSchema);

export type CustomLabelsMap = z.infer<typeof CustomLabelsMapSchema>;

export const DomainRuleSchema = z.object({
  domainPattern: z.string().min(1),
  customLabel: z.string().optional(),
  groupingMode: GroupingModeSchema.optional(),
  excluded: z.boolean().default(false),
  protectedFromCleanup: z.boolean().default(false),
  priority: z.number().int().default(0),
});

export type DomainRule = z.infer<typeof DomainRuleSchema>;

export const DomainRulesListSchema = z.array(DomainRuleSchema);

export type DomainRulesList = z.infer<typeof DomainRulesListSchema>;

export const ProtectedDomainsSchema = z.array(z.string().min(1));

export type ProtectedDomains = z.infer<typeof ProtectedDomainsSchema>;

export const STORAGE_KEYS = {
  settings: 'sto_settings',
  customLabels: 'sto_customLabels',
  domainRules: 'sto_domainRules',
  protectedDomains: 'sto_protectedDomains',
  schemaVersion: 'sto_schemaVersion',
} as const;

export const CURRENT_SCHEMA_VERSION = 1;
