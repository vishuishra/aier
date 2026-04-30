import { useState, useEffect } from 'react';
import { useDashboardStore } from './store';
import type { Settings } from '../../lib/storage/schemas';

export default function SettingsPage() {
  const { settings, protectedDomains, saveSettings, saveProtectedDomains } = useDashboardStore();

  const [form, setForm] = useState<Settings>({ ...settings });
  const [domainsText, setDomainsText] = useState(protectedDomains.join('\n'));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm({ ...settings });
  }, [settings]);

  useEffect(() => {
    setDomainsText(protectedDomains.join('\n'));
  }, [protectedDomains]);

  const handleSave = async () => {
    await saveSettings(form);
    const domains = domainsText
      .split('\n')
      .map((d) => d.trim())
      .filter(Boolean);
    await saveProtectedDomains(domains);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="p-6">
      <h2 className="mb-6 text-xl font-semibold text-gray-900">Settings</h2>

      <div className="max-w-lg space-y-6">
        {/* Grouping Mode */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Grouping Mode</label>
          <select
            value={form.groupingMode}
            onChange={(e) => setForm({ ...form, groupingMode: e.target.value as 'etld+1' | 'exact-subdomain' })}
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="etld+1">eTLD+1 (group subdomains together)</option>
            <option value="exact-subdomain">Exact Subdomain (separate groups)</option>
          </select>
          <p className="mt-1 text-xs text-gray-400">
            eTLD+1 groups mail.google.com and docs.google.com together. Exact subdomain keeps them separate.
          </p>
        </div>

        {/* Skip Pinned Tabs */}
        <div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.skipPinnedTabs}
              onChange={(e) => setForm({ ...form, skipPinnedTabs: e.target.checked })}
            />
            Skip pinned tabs (do not group them)
          </label>
        </div>

        {/* Min Tabs Per Group */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Minimum Tabs Per Group</label>
          <input
            type="number"
            min={2}
            max={10}
            value={form.minTabsPerGroup}
            onChange={(e) => setForm({ ...form, minTabsPerGroup: Math.max(2, parseInt(e.target.value, 10) || 2) })}
            className="w-24 rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <p className="mt-1 text-xs text-gray-400">
            Domains with fewer tabs than this will not be grouped.
          </p>
        </div>

        {/* Reconcile Interval */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Reconcile Interval (minutes)</label>
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={form.reconcileIntervalMinutes}
            onChange={(e) => setForm({ ...form, reconcileIntervalMinutes: Math.max(0.5, parseFloat(e.target.value) || 1) })}
            className="w-24 rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <p className="mt-1 text-xs text-gray-400">
            How often the extension runs a full reconciliation pass.
          </p>
        </div>

        {/* Protected Domains */}
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">Protected Domains</label>
          <textarea
            value={domainsText}
            onChange={(e) => setDomainsText(e.target.value)}
            rows={5}
            placeholder="One domain per line, e.g.&#10;gmail.com&#10;github.com"
            className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <p className="mt-1 text-xs text-gray-400">
            Protected domains will not appear in smart cleaner suggestions.
          </p>
        </div>

        {/* Save */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => void handleSave()}
            className="rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Save Settings
          </button>
          {saved && <span className="text-sm text-green-600">Saved</span>}
        </div>
      </div>
    </div>
  );
}
