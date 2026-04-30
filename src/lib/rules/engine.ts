import type { DomainRule, DomainRulesList } from '../storage/schemas';
import type { DomainKey, GroupingMode } from '../../types';

// ---------------------------------------------------------------------------
// Rule matching
// ---------------------------------------------------------------------------

/**
 * Checks whether a domain key matches a rule's domainPattern.
 * Supports:
 *  - Exact match:   "github.com"
 *  - Wildcard:      "*.google.com" (matches "mail.google.com", "google.com")
 *  - Regex:         "/^(docs|drive)\.google\.com$/"
 */
export function domainMatchesPattern(
  domainKey: DomainKey,
  pattern: string,
): boolean {
  if (pattern.startsWith('/') && pattern.endsWith('/')) {
    const inner = pattern.slice(1, -1);
    try {
      return new RegExp(inner).test(domainKey);
    } catch {
      return false;
    }
  }

  if (pattern.startsWith('*.')) {
    const suffix = pattern.slice(2);
    return domainKey === suffix || domainKey.endsWith(`.${suffix}`);
  }

  return domainKey === pattern;
}

// ---------------------------------------------------------------------------
// Resolve the best-matching rule for a domain
// ---------------------------------------------------------------------------

export interface ResolvedRule {
  /** The rule that matched */
  rule: DomainRule;
  /** Index in the original list (for tie-breaking) */
  index: number;
}

/**
 * Finds the single best-matching rule for a domain key.
 * When multiple rules match, the one with the highest `priority` wins.
 * If priorities are equal, the rule that appears later in the list wins
 * (last-wins semantics).
 */
export function resolveRule(
  domainKey: DomainKey,
  rules: DomainRulesList,
): ResolvedRule | null {
  let best: ResolvedRule | null = null;

  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    if (!domainMatchesPattern(domainKey, rule.domainPattern)) {
      continue;
    }

    if (
      best === null ||
      rule.priority > best.rule.priority ||
      (rule.priority === best.rule.priority && i > best.index)
    ) {
      best = { rule, index: i };
    }
  }

  return best;
}

// ---------------------------------------------------------------------------
// Query helpers used during grouping and cleanup
// ---------------------------------------------------------------------------

export interface DomainRuleEffect {
  /** If true the domain should be excluded from grouping entirely */
  excluded: boolean;
  /** Override label (takes priority over auto-generated display name) */
  customLabel: string | undefined;
  /** Override grouping mode for this domain */
  groupingMode: GroupingMode | undefined;
  /** If true the domain should be protected from cleanup suggestions */
  protectedFromCleanup: boolean;
}

const DEFAULT_EFFECT: DomainRuleEffect = {
  excluded: false,
  customLabel: undefined,
  groupingMode: undefined,
  protectedFromCleanup: false,
};

/**
 * Returns the effective rule overrides for a tab, checking both its hostname
 * and its eTLD+1 domain key against rule patterns. This ensures a rule for
 * "ads.example.com" matches even though the domain key is "example.com",
 * and a rule for "example.com" also matches subdomains in eTLD+1 mode.
 */
export function resolveEffectForTab(
  hostname: string,
  domainKey: DomainKey,
  rules: DomainRulesList,
): DomainRuleEffect {
  let best: ResolvedRule | null = null;

  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];
    const matchesHostname = domainMatchesPattern(hostname, rule.domainPattern);
    const matchesKey = hostname !== domainKey && domainMatchesPattern(domainKey, rule.domainPattern);

    if (!matchesHostname && !matchesKey) {
      continue;
    }

    if (
      best === null ||
      rule.priority > best.rule.priority ||
      (rule.priority === best.rule.priority && i > best.index)
    ) {
      best = { rule, index: i };
    }
  }

  if (!best) {
    return { ...DEFAULT_EFFECT };
  }

  const { rule } = best;
  return {
    excluded: rule.excluded,
    customLabel: rule.customLabel,
    groupingMode: rule.groupingMode,
    protectedFromCleanup: rule.protectedFromCleanup,
  };
}

/**
 * Returns the effective rule overrides for a domain key only.
 * Use resolveEffectForTab when you have both hostname and domain key.
 */
export function resolveEffectForDomain(
  domainKey: DomainKey,
  rules: DomainRulesList,
): DomainRuleEffect {
  const resolved = resolveRule(domainKey, rules);
  if (!resolved) {
    return { ...DEFAULT_EFFECT };
  }

  const { rule } = resolved;
  return {
    excluded: rule.excluded,
    customLabel: rule.customLabel,
    groupingMode: rule.groupingMode,
    protectedFromCleanup: rule.protectedFromCleanup,
  };
}

// ---------------------------------------------------------------------------
// CRUD helpers (thin wrappers that validate + persist)
// ---------------------------------------------------------------------------

import { loadDomainRules, saveDomainRules } from '../storage/sync';
import { DomainRuleSchema } from '../storage/schemas';

export async function getRules(): Promise<DomainRulesList> {
  return loadDomainRules();
}

export async function addRule(rule: DomainRule): Promise<DomainRulesList> {
  const validated = DomainRuleSchema.parse(rule);
  const rules = await loadDomainRules();
  rules.push(validated);
  await saveDomainRules(rules);
  return rules;
}

export async function updateRule(
  index: number,
  rule: DomainRule,
): Promise<DomainRulesList> {
  const validated = DomainRuleSchema.parse(rule);
  const rules = await loadDomainRules();
  if (index < 0 || index >= rules.length) {
    throw new RangeError(`Rule index ${index} out of bounds (${rules.length} rules)`);
  }
  rules[index] = validated;
  await saveDomainRules(rules);
  return rules;
}

export async function removeRule(index: number): Promise<DomainRulesList> {
  const rules = await loadDomainRules();
  if (index < 0 || index >= rules.length) {
    throw new RangeError(`Rule index ${index} out of bounds (${rules.length} rules)`);
  }
  rules.splice(index, 1);
  await saveDomainRules(rules);
  return rules;
}
