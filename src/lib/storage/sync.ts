import {
  CURRENT_SCHEMA_VERSION,
  CustomLabelsMapSchema,
  DomainRulesListSchema,
  ProtectedDomainsSchema,
  SettingsSchema,
  STORAGE_KEYS,
  type CustomLabel,
  type CustomLabelsMap,
  type DomainRulesList,
  type ProtectedDomains,
  type Settings,
} from './schemas';

function getSync(): chrome.storage.SyncStorageArea {
  return chrome.storage.sync;
}

async function getRaw(key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    getSync().get(key, (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(`storage.sync.get failed: ${chrome.runtime.lastError.message ?? 'unknown'}`));
        return;
      }
      resolve(result[key]);
    });
  });
}

async function setRaw(key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    getSync().set({ [key]: value }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(`storage.sync.set failed: ${chrome.runtime.lastError.message ?? 'unknown'}`));
        return;
      }
      resolve();
    });
  });
}

export async function loadSettings(): Promise<Settings> {
  const raw = await getRaw(STORAGE_KEYS.settings);
  if (raw === undefined || raw === null) {
    return SettingsSchema.parse({});
  }
  return SettingsSchema.parse(raw);
}

export async function saveSettings(settings: Settings): Promise<void> {
  const validated = SettingsSchema.parse(settings);
  await setRaw(STORAGE_KEYS.settings, validated);
}

export async function loadCustomLabels(): Promise<CustomLabelsMap> {
  const raw = await getRaw(STORAGE_KEYS.customLabels);
  if (raw === undefined || raw === null) {
    return {};
  }
  return CustomLabelsMapSchema.parse(raw);
}

export async function saveCustomLabels(labels: CustomLabelsMap): Promise<void> {
  const validated = CustomLabelsMapSchema.parse(labels);
  await setRaw(STORAGE_KEYS.customLabels, validated);
}

export async function setCustomLabel(domainKey: string, label: string, locked = false): Promise<void> {
  const labels = await loadCustomLabels();
  labels[domainKey] = {
    domainKey,
    label,
    locked,
    updatedAt: Date.now(),
  };
  await saveCustomLabels(labels);
}

export async function getCustomLabel(domainKey: string): Promise<CustomLabel | null> {
  const labels = await loadCustomLabels();
  return labels[domainKey] ?? null;
}

export async function removeCustomLabel(domainKey: string): Promise<void> {
  const labels = await loadCustomLabels();
  delete labels[domainKey];
  await saveCustomLabels(labels);
}

export async function loadDomainRules(): Promise<DomainRulesList> {
  const raw = await getRaw(STORAGE_KEYS.domainRules);
  if (raw === undefined || raw === null) {
    return [];
  }
  return DomainRulesListSchema.parse(raw);
}

export async function saveDomainRules(rules: DomainRulesList): Promise<void> {
  const validated = DomainRulesListSchema.parse(rules);
  await setRaw(STORAGE_KEYS.domainRules, validated);
}

export async function loadProtectedDomains(): Promise<ProtectedDomains> {
  const raw = await getRaw(STORAGE_KEYS.protectedDomains);
  if (raw === undefined || raw === null) {
    return [];
  }
  return ProtectedDomainsSchema.parse(raw);
}

export async function saveProtectedDomains(domains: ProtectedDomains): Promise<void> {
  const validated = ProtectedDomainsSchema.parse(domains);
  await setRaw(STORAGE_KEYS.protectedDomains, validated);
}

export async function getStorageQuotaUsage(): Promise<{ bytesInUse: number; quota: number }> {
  return new Promise((resolve, reject) => {
    getSync().getBytesInUse(null, (bytesInUse) => {
      if (chrome.runtime.lastError) {
        reject(
          new Error(`storage.sync.getBytesInUse failed: ${chrome.runtime.lastError.message ?? 'unknown'}`),
        );
        return;
      }
      resolve({ bytesInUse, quota: chrome.storage.sync.QUOTA_BYTES ?? 102400 });
    });
  });
}

export async function migrateStorageIfNeeded(): Promise<void> {
  const raw = await getRaw(STORAGE_KEYS.schemaVersion);
  const currentVersion = typeof raw === 'number' ? raw : 0;

  if (currentVersion >= CURRENT_SCHEMA_VERSION) {
    return;
  }

  if (currentVersion < 1) {
    const settings = await loadSettings();
    await saveSettings(settings);

    const labels = await loadCustomLabels();
    await saveCustomLabels(labels);

    const rules = await loadDomainRules();
    await saveDomainRules(rules);
  }

  await setRaw(STORAGE_KEYS.schemaVersion, CURRENT_SCHEMA_VERSION);
}
