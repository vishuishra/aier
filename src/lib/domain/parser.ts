import { getDomain } from 'tldts';

import type { DomainKey, GroupingMode, NormalizedDomain } from '../../types';

const SPECIAL_PROTOCOLS = new Set([
  'about:',
  'chrome:',
  'chrome-extension:',
  'data:',
  'devtools:',
  'edge:',
  'file:',
  'moz-extension:',
]);

const IPV4_REGEX = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

function isIpv6Address(value: string): boolean {
  return value.includes(':');
}

function isIpAddress(value: string): boolean {
  return IPV4_REGEX.test(value) || isIpv6Address(value);
}

function parseUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function normalizeHostname(hostname: string): string {
  return hostname
    .trim()
    .toLowerCase()
    .replace(/^\[(.*)\]$/, '$1')
    .replace(/\.+$/, '');
}

function toDomainKey(value: string): DomainKey {
  return value as DomainKey;
}

export function isSpecialUrl(url: string): boolean {
  const parsedUrl = parseUrl(url);
  if (!parsedUrl) {
    return true;
  }

  return SPECIAL_PROTOCOLS.has(parsedUrl.protocol);
}

export function formatDomainDisplayName(domainKey: DomainKey): string {
  if (domainKey === 'localhost' || isIpAddress(domainKey)) {
    return domainKey;
  }

  const [firstLabel] = domainKey.split('.');
  if (!firstLabel) {
    return domainKey;
  }

  return `${firstLabel[0].toUpperCase()}${firstLabel.slice(1)}`;
}

function keyFromHostname(hostname: string, mode: GroupingMode): DomainKey {
  if (mode === 'exact-subdomain') {
    return toDomainKey(hostname);
  }

  if (hostname === 'localhost' || isIpAddress(hostname)) {
    return toDomainKey(hostname);
  }

  const rootDomain = getDomain(hostname, { allowPrivateDomains: true });
  return toDomainKey(rootDomain ?? hostname);
}

export function getDomainKey(url: string, mode: GroupingMode = 'etld+1'): DomainKey | null {
  const normalized = normalizeDomain(url, mode);
  return normalized?.key ?? null;
}

export function normalizeDomain(
  url: string,
  mode: GroupingMode = 'etld+1',
): NormalizedDomain | null {
  if (isSpecialUrl(url)) {
    return null;
  }

  const parsedUrl = parseUrl(url);
  if (!parsedUrl) {
    return null;
  }

  const hostname = normalizeHostname(parsedUrl.hostname);
  if (!hostname) {
    return null;
  }

  const key = keyFromHostname(hostname, mode);

  return {
    key,
    mode,
    hostname,
    displayName: formatDomainDisplayName(key),
  };
}
