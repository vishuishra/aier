import { useState, useEffect, useCallback } from 'react';
import type { CleanerSuggestion } from '../../lib/cleaner/scorer';
import { formatReason, formatLastAccessed } from '../../lib/cleaner/scorer';
import {
  generateSuggestions,
  ignoreSuggestion,
  discardTab,
  closeTab,
  closeTabs,
  discardTabs,
} from '../../lib/cleaner/suggestions';

type ActionType = 'ignore' | 'discard' | 'close';

export default function CleanerPage() {
  const [suggestions, setSuggestions] = useState<CleanerSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [stats, setStats] = useState({ reviewed: 0, closed: 0, discarded: 0 });

  const refresh = useCallback(async () => {
    setLoading(true);
    const results = await generateSuggestions();
    setSuggestions(results);
    setSelected(new Set());
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const now = Date.now();

  const toggleSelect = (tabId: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(tabId)) {
        next.delete(tabId);
      } else {
        next.add(tabId);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelected(new Set(suggestions.map((s) => s.tabId)));
  };

  const selectNone = () => {
    setSelected(new Set());
  };

  const handleAction = async (tabId: number, action: ActionType) => {
    if (action === 'ignore') {
      ignoreSuggestion(tabId);
      setStats((s) => ({ ...s, reviewed: s.reviewed + 1 }));
    } else if (action === 'discard') {
      await discardTab(tabId);
      setStats((s) => ({ ...s, reviewed: s.reviewed + 1, discarded: s.discarded + 1 }));
    } else if (action === 'close') {
      await closeTab(tabId);
      setStats((s) => ({ ...s, reviewed: s.reviewed + 1, closed: s.closed + 1 }));
    }
    setSuggestions((prev) => prev.filter((s) => s.tabId !== tabId));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(tabId);
      return next;
    });
  };

  const handleBulkAction = async (action: ActionType) => {
    const tabIds = Array.from(selected);
    if (tabIds.length === 0) return;

    if (action === 'ignore') {
      for (const id of tabIds) ignoreSuggestion(id);
      setStats((s) => ({ ...s, reviewed: s.reviewed + tabIds.length }));
    } else if (action === 'discard') {
      await discardTabs(tabIds);
      setStats((s) => ({ ...s, reviewed: s.reviewed + tabIds.length, discarded: s.discarded + tabIds.length }));
    } else if (action === 'close') {
      await closeTabs(tabIds);
      setStats((s) => ({ ...s, reviewed: s.reviewed + tabIds.length, closed: s.closed + tabIds.length }));
    }

    setSuggestions((prev) => prev.filter((s) => !selected.has(s.tabId)));
    setSelected(new Set());
  };

  if (loading) {
    return <div className="p-6 text-gray-500">Scanning tabs...</div>;
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Smart Cleaner</h2>
        <button
          onClick={() => void refresh()}
          className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-500">Reviewed</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{stats.reviewed}</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-500">Closed</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{stats.closed}</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-500">Discarded</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{stats.discarded}</p>
        </div>
      </div>

      {suggestions.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
          <p className="text-gray-500">No stale tabs found. Your browser looks clean.</p>
        </div>
      ) : (
        <>
          {/* Bulk actions */}
          <div className="mb-4 flex items-center gap-3">
            <button onClick={selectAll} className="text-xs text-blue-600 hover:text-blue-800">
              Select all
            </button>
            <button onClick={selectNone} className="text-xs text-gray-500 hover:text-gray-700">
              Select none
            </button>
            {selected.size > 0 && (
              <>
                <span className="text-xs text-gray-400">|</span>
                <span className="text-xs text-gray-500">{selected.size} selected</span>
                <button
                  onClick={() => void handleBulkAction('ignore')}
                  className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
                >
                  Ignore
                </button>
                <button
                  onClick={() => void handleBulkAction('discard')}
                  className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700 hover:bg-amber-50"
                >
                  Discard
                </button>
                <button
                  onClick={() => void handleBulkAction('close')}
                  className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                >
                  Close
                </button>
              </>
            )}
          </div>

          {/* Suggestions list */}
          <div className="space-y-2">
            {suggestions.map((s) => (
              <div
                key={s.tabId}
                className={`flex items-center gap-3 rounded-lg border bg-white px-4 py-3 ${
                  selected.has(s.tabId) ? 'border-blue-300 bg-blue-50' : 'border-gray-200'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected.has(s.tabId)}
                  onChange={() => toggleSelect(s.tabId)}
                  className="shrink-0"
                />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900" title={s.url}>
                    {s.title || s.url}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="text-xs text-gray-400">{s.domainKey}</span>
                    {s.reasons.map((r) => (
                      <span
                        key={r}
                        className="rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-700"
                      >
                        {formatReason(r)}
                      </span>
                    ))}
                    <span className="text-xs text-gray-400">
                      {formatLastAccessed(s.lastAccessed, now)}
                    </span>
                    <span className="text-xs text-gray-300">score: {s.score}</span>
                  </div>
                </div>

                <div className="flex shrink-0 gap-1">
                  <button
                    onClick={() => void handleAction(s.tabId, 'ignore')}
                    className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
                    title="Keep this tab"
                  >
                    Ignore
                  </button>
                  <button
                    onClick={() => void handleAction(s.tabId, 'discard')}
                    className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-700 hover:bg-amber-50"
                    title="Free memory, keep tab"
                  >
                    Discard
                  </button>
                  <button
                    onClick={() => void handleAction(s.tabId, 'close')}
                    className="rounded border border-red-300 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                    title="Close this tab"
                  >
                    Close
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
