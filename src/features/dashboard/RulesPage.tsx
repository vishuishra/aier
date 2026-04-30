import { useState } from 'react';
import { useDashboardStore } from './store';
import type { DomainRule } from '../../lib/storage/schemas';

const EMPTY_RULE: DomainRule = {
  domainPattern: '',
  customLabel: undefined,
  groupingMode: undefined,
  excluded: false,
  protectedFromCleanup: false,
  priority: 0,
};

interface RuleFormProps {
  initial: DomainRule;
  onSave: (rule: DomainRule) => void;
  onCancel: () => void;
  submitLabel: string;
}

function RuleForm({ initial, onSave, onCancel, submitLabel }: RuleFormProps) {
  const [form, setForm] = useState<DomainRule>({ ...initial });
  const [error, setError] = useState('');

  const handleSubmit = () => {
    if (!form.domainPattern.trim()) {
      setError('Domain pattern is required');
      return;
    }
    // Validate regex patterns
    if (form.domainPattern.startsWith('/') && form.domainPattern.endsWith('/')) {
      const inner = form.domainPattern.slice(1, -1);
      try {
        new RegExp(inner);
      } catch {
        setError('Invalid regex pattern');
        return;
      }
    }
    setError('');
    onSave({
      ...form,
      domainPattern: form.domainPattern.trim(),
      customLabel: form.customLabel?.trim() || undefined,
    });
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      <div className="mb-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">Domain Pattern</label>
        <input
          type="text"
          value={form.domainPattern}
          onChange={(e) => setForm({ ...form, domainPattern: e.target.value })}
          placeholder="e.g. github.com, *.google.com, /^docs\./"
          className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
        />
        <p className="mt-1 text-xs text-gray-400">Exact domain, *.wildcard, or /regex/</p>
      </div>

      <div className="mb-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">Custom Label (optional)</label>
        <input
          type="text"
          value={form.customLabel ?? ''}
          onChange={(e) => setForm({ ...form, customLabel: e.target.value || undefined })}
          placeholder="e.g. Dev, Work, Social"
          className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>

      <div className="mb-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">Grouping Mode (optional)</label>
        <select
          value={form.groupingMode ?? ''}
          onChange={(e) => setForm({ ...form, groupingMode: e.target.value ? (e.target.value as 'etld+1' | 'exact-subdomain') : undefined })}
          className="w-full rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
        >
          <option value="">Default (inherit global)</option>
          <option value="etld+1">eTLD+1</option>
          <option value="exact-subdomain">Exact Subdomain</option>
        </select>
      </div>

      <div className="mb-3">
        <label className="mb-1 block text-sm font-medium text-gray-700">Priority</label>
        <input
          type="number"
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value, 10) || 0 })}
          className="w-24 rounded border border-gray-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
        />
        <p className="mt-1 text-xs text-gray-400">Higher priority wins when multiple rules match</p>
      </div>

      <div className="mb-3 flex gap-4">
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.excluded}
            onChange={(e) => setForm({ ...form, excluded: e.target.checked })}
          />
          Exclude from grouping
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.protectedFromCleanup}
            onChange={(e) => setForm({ ...form, protectedFromCleanup: e.target.checked })}
          />
          Protected from cleanup
        </label>
      </div>

      <div className="flex gap-2">
        <button
          onClick={handleSubmit}
          className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          {submitLabel}
        </button>
        <button
          onClick={onCancel}
          className="rounded-md border border-gray-300 px-4 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function RulesPage() {
  const { rules, addRule, updateRule, deleteRule } = useDashboardStore();
  const [showAdd, setShowAdd] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);

  const handleAdd = async (rule: DomainRule) => {
    await addRule(rule);
    setShowAdd(false);
  };

  const handleUpdate = async (index: number, rule: DomainRule) => {
    await updateRule(index, rule);
    setEditIndex(null);
  };

  const handleDelete = async (index: number) => {
    await deleteRule(index);
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Domain Rules</h2>
        {!showAdd && (
          <button
            onClick={() => { setShowAdd(true); setEditIndex(null); }}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Add Rule
          </button>
        )}
      </div>

      {showAdd && (
        <div className="mb-6">
          <RuleForm
            initial={EMPTY_RULE}
            onSave={(r) => void handleAdd(r)}
            onCancel={() => setShowAdd(false)}
            submitLabel="Add Rule"
          />
        </div>
      )}

      {rules.length === 0 && !showAdd && (
        <p className="text-gray-500">No rules configured. Add a rule to customize grouping per domain.</p>
      )}

      <div className="space-y-3">
        {rules.map((rule, index) => (
          <div key={index}>
            {editIndex === index ? (
              <RuleForm
                initial={rule}
                onSave={(r) => void handleUpdate(index, r)}
                onCancel={() => setEditIndex(null)}
                submitLabel="Update Rule"
              />
            ) : (
              <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3">
                <div className="flex items-center gap-4">
                  <span className="font-mono text-sm text-gray-900">{rule.domainPattern}</span>
                  {rule.customLabel && (
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">{rule.customLabel}</span>
                  )}
                  {rule.excluded && (
                    <span className="rounded bg-red-50 px-2 py-0.5 text-xs text-red-700">excluded</span>
                  )}
                  {rule.protectedFromCleanup && (
                    <span className="rounded bg-green-50 px-2 py-0.5 text-xs text-green-700">protected</span>
                  )}
                  {rule.groupingMode && (
                    <span className="text-xs text-gray-400">{rule.groupingMode}</span>
                  )}
                  <span className="text-xs text-gray-400">priority: {rule.priority}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setEditIndex(index); setShowAdd(false); }}
                    className="text-xs text-blue-600 hover:text-blue-800"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => void handleDelete(index)}
                    className="text-xs text-red-600 hover:text-red-800"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
