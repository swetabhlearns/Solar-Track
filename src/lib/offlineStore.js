import { DEFAULT_LOCALE, DEFAULT_RATE, DEFAULT_VILLAGE_ID, STORAGE_KEY, uid } from './helpers.js';

const DB_NAME = 'suryagrid-pwa';
const DB_VERSION = 2;
const STORE_NAME = 'kv';
const SNAPSHOT_KEY = 'snapshot';

function hasIndexedDb() {
  return typeof indexedDB !== 'undefined';
}

function openDatabase() {
  if (!hasIndexedDb()) {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function withStore(mode, callback) {
  const db = await openDatabase();
  if (!db) return null;

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    const result = callback(store);
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
  });
}

function safeLocalStorageRead(key) {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeLocalStorageWrite(key, value) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage failures in restricted browser contexts.
  }
}

function normalizeText(value, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function normalizeNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeTimestamp(value, fallback) {
  if (!value) return fallback;
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime()) ? fallback : timestamp.toISOString();
}

function baseRecord(record, prefix) {
  const createdAt = normalizeTimestamp(record?.createdAt, new Date().toISOString());
  const updatedAt = normalizeTimestamp(record?.updatedAt, createdAt);

  return {
    id: normalizeText(record?.id, uid(prefix)),
    createdAt,
    updatedAt,
    deletedAt: record?.deletedAt ? normalizeTimestamp(record.deletedAt, null) : null,
    revision: Math.max(1, normalizeNumber(record?.revision, 1)),
    syncStatus: normalizeText(record?.syncStatus, 'synced'),
  };
}

function normalizeFamily(record) {
  const base = baseRecord(record, 'family');
  return {
    ...base,
    headName: normalizeText(record?.headName),
    phoneNumber: normalizeText(record?.phoneNumber),
    houseNumber: normalizeText(record?.houseNumber),
    connectionType: record?.connectionType === 'PREMIUM' ? 'PREMIUM' : 'BASIC',
    active: record?.active !== undefined ? Boolean(record.active) : true,
  };
}

function normalizeSolarSession(record) {
  const base = baseRecord(record, 'solar-session');
  const startTime = normalizeTimestamp(record?.startTime, base.createdAt);
  return {
    ...base,
    startTime,
    endTime: record?.endTime ? normalizeTimestamp(record.endTime, null) : null,
    operatorId: normalizeText(record?.operatorId, 'operator-local'),
    note: normalizeText(record?.note),
  };
}

function normalizeUsage(record) {
  const base = baseRecord(record, 'usage');
  return {
    ...base,
    familyId: normalizeText(record?.familyId),
    solarSessionId: normalizeText(record?.solarSessionId),
    unitsConsumed: normalizeNumber(record?.unitsConsumed),
    hoursUsed: normalizeNumber(record?.hoursUsed),
    note: normalizeText(record?.note),
  };
}

function normalizePayment(record) {
  const base = baseRecord(record, 'payment');
  return {
    ...base,
    familyId: normalizeText(record?.familyId),
    amount: normalizeNumber(record?.amount),
    method: record?.method === 'UPI' ? 'UPI' : 'CASH',
    notes: normalizeText(record?.notes),
  };
}

function normalizeMutation(record) {
  return {
    id: normalizeText(record?.id, uid('mutation')),
    kind: normalizeText(record?.kind),
    action: normalizeText(record?.action, 'upsert'),
    recordId: normalizeText(record?.recordId),
    payload: record?.payload && typeof record.payload === 'object' ? record.payload : null,
    baseRevision: normalizeNumber(record?.baseRevision),
    villageId: normalizeText(record?.villageId, DEFAULT_VILLAGE_ID),
    deviceId: normalizeText(record?.deviceId, 'device-local'),
    createdAt: normalizeTimestamp(record?.createdAt, new Date().toISOString()),
  };
}

function normalizeArray(items, mapper) {
  return Array.isArray(items) ? items.map(mapper).filter(Boolean) : [];
}

export function createEmptyState() {
  const deviceId = uid('device');
  return {
    auth: {
      isAuthenticated: false,
      operator: {
        id: 'operator-local',
        name: 'Village Operator',
        phoneNumber: '',
      },
      token: null,
      lastLoginAt: null,
    },
    settings: {
      locale: DEFAULT_LOCALE,
      ratePerUnit: DEFAULT_RATE,
      rateRevision: 0,
    },
    meta: {
      villageId: DEFAULT_VILLAGE_ID,
      deviceId,
      schemaVersion: 2,
    },
    families: [],
    solarSessions: [],
    usageRecords: [],
    payments: [],
    sync: {
      status: 'idle',
      cursor: 0,
      lastSyncedAt: null,
      lastError: null,
      pendingMutations: [],
    },
  };
}

export function normalizeState(raw) {
  const base = createEmptyState();
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const safe = raw;
  const settings = safe.settings && typeof safe.settings === 'object' ? safe.settings : {};
  const auth = safe.auth && typeof safe.auth === 'object' ? safe.auth : {};
  const meta = safe.meta && typeof safe.meta === 'object' ? safe.meta : {};
  const sync = safe.sync && typeof safe.sync === 'object' ? safe.sync : {};

  return {
    auth: {
      isAuthenticated: Boolean(auth.isAuthenticated),
      operator: {
        id: normalizeText(auth.operator?.id, base.auth.operator.id),
        name: normalizeText(auth.operator?.name, base.auth.operator.name),
        phoneNumber: normalizeText(auth.operator?.phoneNumber),
      },
      token: auth.token || null,
      lastLoginAt: auth.lastLoginAt ? normalizeTimestamp(auth.lastLoginAt, null) : null,
    },
    settings: {
      locale: normalizeText(settings.locale, base.settings.locale),
      ratePerUnit: normalizeNumber(settings.ratePerUnit, base.settings.ratePerUnit),
      rateRevision: normalizeNumber(settings.rateRevision, base.settings.rateRevision),
    },
    meta: {
      villageId: normalizeText(meta.villageId, DEFAULT_VILLAGE_ID || base.meta.villageId),
      deviceId: normalizeText(meta.deviceId, base.meta.deviceId),
      schemaVersion: 2,
    },
    families: normalizeArray(safe.families, normalizeFamily),
    solarSessions: normalizeArray(safe.solarSessions, normalizeSolarSession),
    usageRecords: normalizeArray(safe.usageRecords, normalizeUsage),
    payments: normalizeArray(safe.payments, normalizePayment),
    sync: {
      status: normalizeText(sync.status, base.sync.status),
      cursor: normalizeNumber(sync.cursor, base.sync.cursor),
      lastSyncedAt: sync.lastSyncedAt ? normalizeTimestamp(sync.lastSyncedAt, null) : null,
      lastError: normalizeText(sync.lastError, ''),
      pendingMutations: normalizeArray(sync.pendingMutations, normalizeMutation),
    },
  };
}

export async function loadState() {
  try {
    const db = await openDatabase();
    if (db) {
      const snapshot = await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get(SNAPSHOT_KEY);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result || null);
      });

      if (snapshot) {
        return normalizeState(snapshot);
      }
    }
  } catch {
    // Fall through to localStorage fallback.
  }

  const raw = safeLocalStorageRead(STORAGE_KEY);
  if (!raw) {
    return createEmptyState();
  }

  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    return createEmptyState();
  }
}

export async function saveState(state) {
  const snapshot = normalizeState(state);
  safeLocalStorageWrite(STORAGE_KEY, JSON.stringify(snapshot));

  try {
    await withStore('readwrite', (store) => {
      store.put(snapshot, SNAPSHOT_KEY);
    });
  } catch {
    // Ignore IndexedDB failures. localStorage fallback keeps the app usable.
  }

  return snapshot;
}

export function makeMutation({ kind, action, recordId, payload, baseRevision, villageId, deviceId }) {
  return normalizeMutation({
    id: uid('mutation'),
    kind,
    action,
    recordId,
    payload,
    baseRevision,
    villageId,
    deviceId,
    createdAt: new Date().toISOString(),
  });
}

export function nextRecordRevision(record) {
  return normalizeNumber(record?.revision, 0) + 1;
}
