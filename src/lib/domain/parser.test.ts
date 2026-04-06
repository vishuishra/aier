import { describe, expect, it } from 'vitest';

import {
  formatDomainDisplayName,
  getDomainKey,
  isSpecialUrl,
  normalizeDomain,
} from './parser';

describe('domain parser', () => {
  it('extracts eTLD+1 key for subdomains', () => {
    expect(getDomainKey('https://mail.google.com')).toBe('google.com');
  });

  it('keeps exact hostname in exact-subdomain mode', () => {
    expect(getDomainKey('https://gist.github.com/user', 'exact-subdomain')).toBe('gist.github.com');
  });

  it('groups related subdomains together in etld+1 mode', () => {
    const keyA = getDomainKey('https://github.com');
    const keyB = getDomainKey('https://gist.github.com/snippet');

    expect(keyA).toBe('github.com');
    expect(keyA).toBe(keyB);
  });

  it('keeps related subdomains separate in exact-subdomain mode', () => {
    const keyA = getDomainKey('https://github.com', 'exact-subdomain');
    const keyB = getDomainKey('https://gist.github.com/snippet', 'exact-subdomain');

    expect(keyA).toBe('github.com');
    expect(keyB).toBe('gist.github.com');
    expect(keyA).not.toBe(keyB);
  });

  it('handles localhost and IP addresses', () => {
    expect(getDomainKey('http://localhost:3000')).toBe('localhost');
    expect(getDomainKey('http://127.0.0.1:8080/path')).toBe('127.0.0.1');
    expect(getDomainKey('http://[::1]:5173')).toBe('::1');
  });

  it('returns null for malformed URLs', () => {
    expect(getDomainKey('not-a-valid-url')).toBeNull();
    expect(normalizeDomain('www.github.com')).toBeNull();
  });

  it('treats browser/internal schemes as special URLs', () => {
    expect(isSpecialUrl('chrome://extensions')).toBe(true);
    expect(isSpecialUrl('about:blank')).toBe(true);
    expect(isSpecialUrl('file:///Users/demo/file.txt')).toBe(true);
    expect(isSpecialUrl('chrome-extension://abc/index.html')).toBe(true);
    expect(isSpecialUrl('data:text/plain,hello')).toBe(true);
    expect(isSpecialUrl('https://example.com')).toBe(false);
  });

  it('returns null for special URLs in normalization', () => {
    expect(normalizeDomain('chrome://settings')).toBeNull();
    expect(normalizeDomain('about:blank')).toBeNull();
  });

  it('formats display names from keys', () => {
    expect(formatDomainDisplayName('google.com')).toBe('Google');
    expect(formatDomainDisplayName('gist.github.com')).toBe('Gist');
    expect(formatDomainDisplayName('localhost')).toBe('localhost');
    expect(formatDomainDisplayName('127.0.0.1')).toBe('127.0.0.1');
  });

  it('returns normalized domain payload', () => {
    expect(normalizeDomain('https://mail.google.com')).toEqual({
      key: 'google.com',
      mode: 'etld+1',
      hostname: 'mail.google.com',
      displayName: 'Google',
    });
  });
});
