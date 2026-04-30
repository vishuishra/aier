import { useDashboardStore } from './store';
import { useEffect } from 'react';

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

export default function OverviewPage() {
  const {
    windows,
    loading,
    groupWindow,
    groupAllWindows,
    repairWindow,
    repairAllWindows,
    restoreHistory,
    fetchRestoreHistory,
    clearRestoreHistory,
  } = useDashboardStore();

  useEffect(() => {
    void fetchRestoreHistory();
  }, [fetchRestoreHistory]);

  if (loading) {
    return <div className="p-6 text-gray-500">Loading...</div>;
  }

  const totalGroups = windows.reduce((s, w) => s + w.groups.length, 0);
  const totalTabs = windows.reduce((s, w) => s + w.totalTabs, 0);
  const totalUngrouped = windows.reduce((s, w) => s + w.ungroupedTabs.length, 0);

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Overview</h2>
        <div className="flex gap-2">
          <button
            onClick={() => void repairAllWindows()}
            className="rounded-md border border-amber-400 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100"
          >
            Repair All Windows
          </button>
          <button
            onClick={() => void groupAllWindows()}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Group All Windows
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-8 grid grid-cols-4 gap-4">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-500">Windows</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{windows.length}</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-500">Total Tabs</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{totalTabs}</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-500">Groups</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{totalGroups}</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-500">Ungrouped</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{totalUngrouped}</p>
        </div>
      </div>

      {/* Windows */}
      {windows.map((win) => (
        <div key={win.windowId} className="mb-6 rounded-lg border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
            <div>
              <span className="font-medium text-gray-900">Window {win.windowId}</span>
              <span className="ml-2 text-sm text-gray-500">
                {win.totalTabs} tab{win.totalTabs !== 1 ? 's' : ''}
              </span>
            </div>
            <button
              onClick={() => void repairWindow(win.windowId)}
              className="rounded-md border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50"
            >
              Repair
            </button>
            <button
              onClick={() => void groupWindow(win.windowId)}
              className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              Group This Window
            </button>
          </div>

          <div className="p-4">
            {/* Groups */}
            {win.groups.length > 0 && (
              <div className="mb-4">
                {win.groups.map((group) => (
                  <div key={group.groupId} className="mb-3 last:mb-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${colorClass(group.color)}`}>
                        {group.title || '(unnamed)'}
                      </span>
                      <span className="text-xs text-gray-400">{group.domainKey}</span>
                      <span className="text-xs text-gray-400">
                        {group.tabs.length} tab{group.tabs.length !== 1 ? 's' : ''}
                      </span>
                      {group.isLocked && (
                        <span className="text-xs text-amber-600">locked</span>
                      )}
                    </div>
                    <ul className="ml-4 space-y-0.5">
                      {group.tabs.map((tab) => (
                        <li key={tab.id} className="truncate text-sm text-gray-600" title={tab.url}>
                          {tab.title || tab.url}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {/* Ungrouped */}
            {win.ungroupedTabs.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-medium text-gray-400 uppercase tracking-wide">Ungrouped</p>
                <ul className="space-y-0.5">
                  {win.ungroupedTabs.map((tab) => (
                    <li key={tab.id} className="truncate text-sm text-gray-500" title={tab.url}>
                      {tab.title || tab.url}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {win.groups.length === 0 && win.ungroupedTabs.length === 0 && (
              <p className="text-sm text-gray-400">No tabs in this window</p>
            )}
          </div>
        </div>
      ))}

      {windows.length === 0 && (
        <p className="text-gray-500">No windows found.</p>
      )}

      {/* Restore History */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold text-gray-900">Restore History</h3>
          {restoreHistory.length > 0 && (
            <button
              onClick={() => void clearRestoreHistory()}
              className="text-xs text-red-600 hover:text-red-800"
            >
              Clear History
            </button>
          )}
        </div>
        {restoreHistory.length === 0 ? (
          <p className="text-sm text-gray-400">No restore events recorded yet.</p>
        ) : (
          <div className="rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
            {restoreHistory.map((event) => (
              <div key={event.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <span className="inline-block rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 mr-2">
                    {event.trigger}
                  </span>
                  <span className="text-gray-600">
                    Window {event.windowId} -- {event.tabCount} tabs, {event.groupCount} groups
                  </span>
                </div>
                <span className="text-xs text-gray-400">
                  {new Date(event.restoredAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
