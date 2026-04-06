import Dexie, { type EntityTable } from 'dexie';

export interface TabSnapshot {
  id?: number;
  tabId: number;
  windowId: number;
  url: string;
  domainKey: string;
  title: string;
  capturedAt: number;
}

export interface DomainStat {
  id?: number;
  domainKey: string;
  openCount: number;
  totalActiveMs: number;
  lastSeenAt: number;
}

export interface RestoreEvent {
  id?: number;
  windowId: number;
  restoredAt: number;
  tabCount: number;
  groupCount: number;
  trigger: 'crash' | 'restart' | 'update' | 'manual';
}

export class SmartTabOrganizerDB extends Dexie {
  tabSnapshots!: EntityTable<TabSnapshot, 'id'>;
  domainStats!: EntityTable<DomainStat, 'id'>;
  restoreEvents!: EntityTable<RestoreEvent, 'id'>;

  constructor() {
    super('SmartTabOrganizer');
    this.version(1).stores({
      tabSnapshots: '++id, tabId, windowId, domainKey, capturedAt',
      domainStats: '++id, &domainKey, lastSeenAt',
      restoreEvents: '++id, windowId, restoredAt, trigger',
    });
  }
}

export const db = new SmartTabOrganizerDB();
