export type DomainKey = string;

export type GroupingMode = 'etld+1' | 'exact-subdomain';

export interface NormalizedDomain {
  key: DomainKey;
  mode: GroupingMode;
  hostname: string;
  displayName: string;
}
