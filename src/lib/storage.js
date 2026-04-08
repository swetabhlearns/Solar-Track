import { DEFAULT_RATE, STORAGE_KEY } from './helpers.js';

export function createEmptyState() {
  return {
    settings: {
      ratePerUnit: DEFAULT_RATE,
    },
    families: [],
    solarEvents: [],
    usageRecords: [],
    payments: [],
  };
}

export function normalizeState(raw) {
  const base = createEmptyState();
  const safe = raw && typeof raw === 'object' ? raw : {};

  return {
    settings: {
      ...base.settings,
      ...(safe.settings || {}),
    },
    families: Array.isArray(safe.families) ? safe.families : [],
    solarEvents: Array.isArray(safe.solarEvents) ? safe.solarEvents : [],
    usageRecords: Array.isArray(safe.usageRecords) ? safe.usageRecords : [],
    payments: Array.isArray(safe.payments) ? safe.payments : [],
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createEmptyState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Local storage can be unavailable in restricted browser contexts.
  }
}
