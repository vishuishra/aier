import { useState } from 'react';
import { useDashboardStore } from './store';

const GROUP_COLORS: Record<string, string> = {
  grey: 'bg-gray-200 text-gray-800',
  blue: 'bg-blue-200 text-blue-800',
  red: 'bg-red-200 text-red-800',
  yellow: 'bg-yellow-200 text-yellow-800',
  green: 'bg-green-200 text-green-800',
  pink: 'bg-pink-200 text-pink-800',
  purple: 'bg-purple-200 text-purple-800',
  cyan: 'bg-cyan-200 text-cyan-800',
  orange: 'bg-orange-200 text-orange-800',
};

function colorClass(color: string): string {
  return GROUP_COLORS[color] ?? GROUP_COLORS.grey;
}

export default function GroupsPage() {
  const { windows, loading, renameGroup, lockGroup, unlockGroup, fetchAll } = useDashboardStore();
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Set<number>>(new Set());

  if (loading) {
    return <div className="p-6 text-gray-500">Loading...</div>;
  }

  const allGroups = windows.flatMap((w) => w.groups);

  const toggleExpand = (groupId: number) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  const startEdit = (domainKey: string, currentTitle: string) => {
    setEditingKey(domainKey);
    setEditValue(currentTitle);
  };

  const commitEdit = async (domainKey: string) => {
    const trimmed = editValue.trim();
    if (trimmed) {
      await renameGroup(domainKey, trimmed);
      await fetchAll();
    }
    setEditingKey(null);
    setEditValue('');
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditValue('');
  };

  return (
    <div className="p-6">
      <h2 className="mb-6 text-xl font-semibold text-gray-900">Groups</h2>

      {allGroups.length === 0 && (
        <p className="text-gray-500">No active groups.</p>
      )}

      <div className="space-y-3">
        {allGroups.map((group) => {
          const isExpanded = expandedGroups.has(group.groupId);
          const isEditing = editingKey === group.domainKey;

          return (
            <div key={group.groupId} className="rounded-lg border border-gray-200 bg-white">
              <div className="flex items-center gap-3 px-4 py-3">
                {/* Expand/collapse */}
                <button
                  onClick={() => toggleExpand(group.groupId)}
                  className="text-gray-400 hover:text-gray-600"
                  title={isExpanded ? 'Collapse' : 'Expand'}
                >
                  {isExpanded ? '\u25BC' : '\u25B6'}
                </button>

                {/* Color badge */}
                <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${colorClass(group.color)}`}>
                  {group.color}
                </span>

                {/* Title / inline edit */}
                {isEditing ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void commitEdit(group.domainKey);
                        if (e.key === 'Escape') cancelEdit();
                      }}
                      className="rounded border border-gray-300 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none"
                      autoFocus
                    />
                    <button
                      onClick={() => void commitEdit(group.domainKey)}
                      className="text-xs text-blue-600 hover:text-blue-800"
                    >
                      Save
                    </button>
                    <button
                      onClick={cancelEdit}
                      className="text-xs text-gray-500 hover:text-gray-700"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => startEdit(group.domainKey, group.title)}
                    className="text-sm font-medium text-gray-900 hover:text-blue-600"
                    title="Click to rename"
                  >
                    {group.title || '(unnamed)'}
                  </button>
                )}

                {/* Domain */}
                <span className="text-xs text-gray-400">{group.domainKey}</span>

                {/* Tab count */}
                <span className="text-xs text-gray-400">
                  {group.tabs.length} tab{group.tabs.length !== 1 ? 's' : ''}
                </span>

                {/* Lock toggle */}
                <button
                  onClick={() => {
                    if (group.isLocked) {
                      void unlockGroup(group.domainKey);
                    } else {
                      void lockGroup(group.domainKey);
                    }
                  }}
                  className={`ml-auto text-xs font-medium ${
                    group.isLocked ? 'text-amber-600 hover:text-amber-800' : 'text-gray-400 hover:text-gray-600'
                  }`}
                  title={group.isLocked ? 'Unlock name' : 'Lock name'}
                >
                  {group.isLocked ? 'Locked' : 'Lock'}
                </button>
              </div>

              {/* Expanded tab list */}
              {isExpanded && (
                <div className="border-t border-gray-100 px-4 py-3">
                  <ul className="space-y-1">
                    {group.tabs.map((tab) => (
                      <li key={tab.id} className="flex items-center gap-2 text-sm">
                        <span className="truncate text-gray-700" title={tab.url}>
                          {tab.title || tab.url}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
