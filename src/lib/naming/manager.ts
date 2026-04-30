import { getDomainKey } from '../domain/parser';
import {
  getCustomLabel,
  loadCustomLabels,
  setCustomLabel,
} from '../storage/sync';
import type { CustomLabel } from '../storage/schemas';

// Group IDs that the extension itself is currently renaming.
// Prevents our own title updates from being treated as user renames.
const extensionRenames = new Set<number>();

const EXTENSION_RENAME_TTL_MS = 3_000;

// ---------------------------------------------------------------------------
// Loop guard: mark group IDs we are about to rename so `onUpdated` ignores them
// ---------------------------------------------------------------------------

export function markExtensionRename(groupId: number): void {
  extensionRenames.add(groupId);
  setTimeout(() => extensionRenames.delete(groupId), EXTENSION_RENAME_TTL_MS);
}

export function isExtensionRename(groupId: number): boolean {
  return extensionRenames.has(groupId);
}

// ---------------------------------------------------------------------------
// Detect a user rename and persist it
// ---------------------------------------------------------------------------

export interface TabGroupChangeInfo {
  title?: string;
  color?: `${chrome.tabGroups.Color}`;
  collapsed?: boolean;
}

export async function handleGroupTitleChange(
  groupId: number,
  changeInfo: TabGroupChangeInfo,
  queryTabsByGroup: (gid: number) => Promise<Array<{ url?: string }>>,
): Promise<void> {
  if (typeof changeInfo.title === 'undefined') return;
  if (isExtensionRename(groupId)) return;

  const newTitle = changeInfo.title ?? '';
  if (!newTitle) return;

  const tabs = await queryTabsByGroup(groupId);
  if (tabs.length === 0) return;

  const url = tabs.find((t) => !!t.url)?.url;
  if (!url) return;

  const domainKey = getDomainKey(url);
  if (!domainKey) return;

  await setCustomLabel(domainKey, newTitle, false);
}

// ---------------------------------------------------------------------------
// Resolve the title to use for a group during reconciliation
// ---------------------------------------------------------------------------

export async function resolveGroupTitle(
  domainKey: string,
  defaultTitle: string,
): Promise<string> {
  const custom = await getCustomLabel(domainKey);
  if (custom && custom.label) {
    return custom.label;
  }
  return defaultTitle;
}

// ---------------------------------------------------------------------------
// Restore all custom labels for existing groups after restart/crash
// ---------------------------------------------------------------------------

export interface GroupRestoreContext {
  groupId: number;
  domainKey: string;
}

export async function resolveLabelsForRestore(
  groups: GroupRestoreContext[],
): Promise<Map<number, string>> {
  const labels = await loadCustomLabels();
  const result = new Map<number, string>();

  for (const group of groups) {
    const custom: CustomLabel | undefined = labels[group.domainKey];
    if (custom && custom.label) {
      result.set(group.groupId, custom.label);
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Lock / unlock a group name
// ---------------------------------------------------------------------------

export async function lockGroupName(domainKey: string): Promise<void> {
  const custom = await getCustomLabel(domainKey);
  if (!custom) return;
  await setCustomLabel(domainKey, custom.label, true);
}

export async function unlockGroupName(domainKey: string): Promise<void> {
  const custom = await getCustomLabel(domainKey);
  if (!custom) return;
  await setCustomLabel(domainKey, custom.label, false);
}

export async function isNameLocked(domainKey: string): Promise<boolean> {
  const custom = await getCustomLabel(domainKey);
  return custom?.locked === true;
}
