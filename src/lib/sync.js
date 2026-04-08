import { makeMutation } from './offlineStore.js';

const DEFAULT_API_BASE = import.meta.env.VITE_SYNC_API_BASE || '';
const DEFAULT_SYNC_TOKEN = import.meta.env.VITE_SYNC_TOKEN || '';

function apiUrl(path, baseUrl = DEFAULT_API_BASE) {
  const normalizedBase = baseUrl ? baseUrl.replace(/\/$/, '') : '';
  return `${normalizedBase}${path}`;
}

function requestHeaders(extra = {}, token = DEFAULT_SYNC_TOKEN) {
  return {
    'content-type': 'application/json',
    ...(token ? { 'x-sync-token': token } : {}),
    ...extra,
  };
}

function sameOrNewer(incoming, current) {
  if (!current) return true;
  const incomingTime = new Date(incoming?.updatedAt || incoming?.createdAt || 0).getTime();
  const currentTime = new Date(current?.updatedAt || current?.createdAt || 0).getTime();
  if (incomingTime !== currentTime) {
    return incomingTime >= currentTime;
  }
  return (Number(incoming?.revision) || 0) >= (Number(current?.revision) || 0);
}

function replaceById(items, incoming) {
  const index = items.findIndex((item) => item.id === incoming.id);
  if (index === -1) {
    return [...items, { ...incoming, syncStatus: 'synced' }];
  }

  const current = items[index];
  if (!sameOrNewer(incoming, current)) {
    return items;
  }

  const next = [...items];
  next[index] = {
    ...current,
    ...incoming,
    syncStatus: 'synced',
  };
  return next;
}

function mergeCollection(items, incomingItems) {
  return incomingItems.reduce((next, item) => replaceById(next, item), items);
}

const collectionMap = {
  family: 'families',
  solarSession: 'solarSessions',
  usage: 'usageRecords',
  payment: 'payments',
};

export function applyRemoteChanges(state, changes = []) {
  let nextState = {
    ...state,
    auth: { ...state.auth },
    settings: { ...state.settings },
    meta: { ...state.meta },
    sync: { ...state.sync, lastError: null },
  };

  for (const change of changes) {
    if (!change || typeof change !== 'object') continue;

    if (change.kind === 'setting' && change.recordId === 'ratePerUnit') {
      const payload = change.record || change.payload || {};
      nextState.settings.ratePerUnit = Number(payload.value ?? nextState.settings.ratePerUnit);
      nextState.settings.rateRevision = Number(payload.revision ?? nextState.settings.rateRevision);
      continue;
    }

    const collectionKey = collectionMap[change.kind];
    if (!collectionKey) continue;
    nextState = {
      ...nextState,
      [collectionKey]: mergeCollection(nextState[collectionKey], [change.record || change]),
    };
  }

  return nextState;
}

export async function syncWithServer({
  apiBase = DEFAULT_API_BASE,
  villageId,
  deviceId,
  cursor,
  pendingMutations,
  fetchImpl = fetch,
}) {
  let nextCursor = cursor ?? 0;
  let acceptedIds = [];

  if (pendingMutations.length) {
    const pushResponse = await fetchImpl(apiUrl('/sync/push', apiBase), {
      method: 'POST',
      headers: requestHeaders(),
      body: JSON.stringify({
        villageId,
        deviceId,
        cursor: nextCursor,
        mutations: pendingMutations,
      }),
    });

    if (!pushResponse.ok) {
      throw new Error(`Push failed with status ${pushResponse.status}`);
    }

    const pushData = await pushResponse.json();
    nextCursor = Number(pushData.cursor ?? nextCursor ?? 0);
    acceptedIds = Array.isArray(pushData.acceptedIds)
      ? pushData.acceptedIds
      : pendingMutations.map((mutation) => mutation.id);
  }

  const pullResponse = await fetchImpl(
    apiUrl(`/sync/pull?since=${encodeURIComponent(nextCursor)}&villageId=${encodeURIComponent(villageId)}`, apiBase),
    {
      method: 'GET',
      headers: requestHeaders(),
    }
  );

  if (!pullResponse.ok) {
    throw new Error(`Pull failed with status ${pullResponse.status}`);
  }

  const pullData = await pullResponse.json();

  return {
    acceptedIds,
    cursor: Number(pullData.cursor ?? nextCursor ?? 0),
    changes: Array.isArray(pullData.changes) ? pullData.changes : [],
  };
}

export async function loginWithWorker({ phoneNumber, password, apiBase = DEFAULT_API_BASE, fetchImpl = fetch }) {
  const response = await fetchImpl(apiUrl('/auth/login', apiBase), {
    method: 'POST',
    headers: requestHeaders(),
    body: JSON.stringify({ phoneNumber, password }),
  });

  if (!response.ok) {
    throw new Error(`Login failed with status ${response.status}`);
  }

  return response.json();
}

export async function fetchSolarSessionsFromServer({
  villageId,
  apiBase = DEFAULT_API_BASE,
  fetchImpl = fetch,
}) {
  const response = await fetchImpl(
    apiUrl(`/solar/sessions?villageId=${encodeURIComponent(villageId)}`, apiBase),
    {
      method: 'GET',
      headers: requestHeaders(),
    }
  );

  if (!response.ok) {
    throw new Error(`Solar sessions fetch failed with status ${response.status}`);
  }

  const data = await response.json();
  return Array.isArray(data.items) ? data.items : [];
}

export function buildMutation(kind, action, payload, context) {
  return makeMutation({
    kind,
    action,
    recordId: payload?.id,
    payload,
    baseRevision: payload?.revision || 0,
    villageId: context.villageId,
    deviceId: context.deviceId,
  });
}
