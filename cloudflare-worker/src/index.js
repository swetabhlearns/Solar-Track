const jsonHeaders = {
  'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'access-control-allow-headers': 'content-type,x-sync-token',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: jsonHeaders,
  });
}

function asNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function nowIso() {
  return new Date().toISOString();
}

function recordTimestamp(value, fallback = nowIso()) {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
}

function collectionForKind(kind) {
  const map = {
    family: 'families',
    solarSession: 'solar_sessions',
    usage: 'usage_records',
    payment: 'payments',
    setting: 'settings',
  };
  return map[kind] || null;
}

async function mongoAction(env, action, body) {
  if (!env.MONGODB_DATA_API_URL || !env.MONGODB_DATA_API_KEY) {
    throw new Error('MongoDB Data API environment variables are missing');
  }

  const response = await fetch(`${env.MONGODB_DATA_API_URL}/action/${action}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'api-key': env.MONGODB_DATA_API_KEY,
    },
    body: JSON.stringify({
      dataSource: env.MONGODB_DATA_SOURCE,
      database: env.MONGODB_DATABASE,
      ...body,
    }),
  });

  if (!response.ok) {
    throw new Error(`MongoDB action ${action} failed with status ${response.status}`);
  }

  return response.json();
}

async function getNextSequence(env, villageId) {
  const result = await mongoAction(env, 'findOneAndUpdate', {
    collection: 'sync_counters',
    filter: { villageId },
    update: {
      $inc: { sequence: 1 },
      $setOnInsert: { villageId, sequence: 0 },
    },
    upsert: true,
    returnDocument: 'after',
  });

  return asNumber(result?.document?.sequence, 0);
}

async function insertSyncEvent(env, villageId, event) {
  await mongoAction(env, 'insertOne', {
    collection: 'sync_events',
    document: {
      ...event,
      villageId,
      createdAt: event.createdAt || nowIso(),
    },
  });
}

function normalizeFamily(payload) {
  return {
    headName: payload.headName || '',
    phoneNumber: payload.phoneNumber || '',
    houseNumber: payload.houseNumber || '',
    connectionType: payload.connectionType === 'PREMIUM' ? 'PREMIUM' : 'BASIC',
    active: payload.active !== undefined ? Boolean(payload.active) : true,
  };
}

function normalizeSolarSession(payload) {
  return {
    startTime: recordTimestamp(payload.startTime, nowIso()),
    endTime: payload.endTime ? recordTimestamp(payload.endTime, null) : null,
    operatorId: payload.operatorId || 'operator-local',
    note: payload.note || '',
  };
}

function normalizeUsage(payload) {
  return {
    familyId: payload.familyId || '',
    solarSessionId: payload.solarSessionId || '',
    unitsConsumed: asNumber(payload.unitsConsumed, 0),
    hoursUsed: asNumber(payload.hoursUsed, 0),
    note: payload.note || '',
  };
}

function normalizePayment(payload) {
  return {
    familyId: payload.familyId || '',
    amount: asNumber(payload.amount, 0),
    method: payload.method === 'UPI' ? 'UPI' : 'CASH',
    notes: payload.notes || '',
  };
}

function normalizedPayload(kind, payload) {
  if (kind === 'family') return normalizeFamily(payload);
  if (kind === 'solarSession') return normalizeSolarSession(payload);
  if (kind === 'usage') return normalizeUsage(payload);
  if (kind === 'payment') return normalizePayment(payload);
  return payload || {};
}

async function writeRecord(env, { kind, recordId, payload, villageId, deviceId, action = 'upsert' }) {
  const collection = collectionForKind(kind);
  if (!collection) {
    throw new Error(`Unsupported kind: ${kind}`);
  }

  if (kind === 'setting') {
    const updatedAt = recordTimestamp(payload.updatedAt, nowIso());
    const revision = asNumber(payload.revision, 0);
    await mongoAction(env, 'updateOne', {
      collection,
      filter: { villageId, key: recordId },
      update: {
        $set: {
          villageId,
          key: recordId,
          value: payload.value,
          updatedAt,
          revision,
          deviceId,
        },
      },
      upsert: true,
    });
    return {
      kind,
      recordId,
      payload: {
        value: payload.value,
        updatedAt,
        revision,
      },
      deviceId,
    };
  }

  const createdAt = recordTimestamp(payload.createdAt, nowIso());
  const updatedAt = recordTimestamp(payload.updatedAt, createdAt);
  const revision = asNumber(payload.revision, 1);
  const record = {
    id: recordId,
    villageId,
    ...normalizedPayload(kind, payload),
    createdAt,
    updatedAt,
    revision,
    deletedAt: action === 'delete' ? recordTimestamp(payload.deletedAt, updatedAt) : payload.deletedAt || null,
    syncStatus: 'synced',
  };

  await mongoAction(env, 'updateOne', {
    collection,
    filter: { villageId, id: recordId },
    update: {
      $set: record,
    },
    upsert: true,
  });

  return {
    kind,
    record,
    deviceId,
  };
}

async function persistMutation(env, mutation) {
  const villageId = mutation.villageId || 'default-village';
  const sequence = await getNextSequence(env, villageId);
  const event = await writeRecord(env, {
    kind: mutation.kind,
    recordId: mutation.recordId,
    payload: mutation.payload || {},
    villageId,
    deviceId: mutation.deviceId || 'device-local',
    action: mutation.action || 'upsert',
  });

  await insertSyncEvent(env, villageId, {
    ...event,
    sequence,
    createdAt: mutation.createdAt || nowIso(),
  });

  return { sequence, event };
}

async function fetchCollection(env, collection, villageId, filter = {}, sort = { updatedAt: -1 }) {
  const result = await mongoAction(env, 'find', {
    collection,
    filter: {
      villageId,
      ...filter,
    },
    sort,
    limit: 500,
  });

  return Array.isArray(result?.documents) ? result.documents : [];
}

async function fetchSingle(env, collection, villageId, id) {
  const result = await mongoAction(env, 'findOne', {
    collection,
    filter: { villageId, id },
  });
  return result?.document || null;
}

async function handleMockLogin(request) {
  const body = await request.json();
  const phoneNumber = body.phoneNumber || '';
  return jsonResponse({
    token: `mock-${phoneNumber || 'operator'}`,
    operator: {
      id: `operator-${phoneNumber || 'local'}`,
      name: 'Village Operator',
      phoneNumber,
    },
  });
}

async function handleFamilies(request, env, url) {
  const villageId = url.searchParams.get('villageId') || 'default-village';

  if (request.method === 'GET') {
    const documents = await fetchCollection(env, 'families', villageId);
    return jsonResponse({ items: documents });
  }

  if (request.method === 'POST') {
    const body = await request.json();
    const payload = {
      id: body.id || crypto.randomUUID(),
      ...normalizeFamily(body),
      createdAt: body.createdAt || nowIso(),
      updatedAt: body.updatedAt || nowIso(),
      revision: asNumber(body.revision, 1),
    };

    await persistMutation(env, {
      id: crypto.randomUUID(),
      kind: 'family',
      action: 'upsert',
      recordId: payload.id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });

    return jsonResponse({ item: payload }, 201);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

async function handleFamilyById(request, env, url, id) {
  const villageId = url.searchParams.get('villageId') || 'default-village';
  const current = await fetchSingle(env, 'families', villageId, id);
  if (!current) {
    return jsonResponse({ error: 'Family not found' }, 404);
  }

  if (request.method === 'PATCH') {
    const body = await request.json();
    const payload = {
      ...current,
      ...normalizeFamily({ ...current, ...body }),
      updatedAt: nowIso(),
      revision: asNumber(current.revision, 0) + 1,
    };

    await persistMutation(env, {
      id: crypto.randomUUID(),
      kind: 'family',
      action: 'upsert',
      recordId: id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });

    return jsonResponse({ item: payload });
  }

  if (request.method === 'DELETE') {
    const payload = {
      ...current,
      deletedAt: nowIso(),
      updatedAt: nowIso(),
      revision: asNumber(current.revision, 0) + 1,
    };

    await persistMutation(env, {
      id: crypto.randomUUID(),
      kind: 'family',
      action: 'delete',
      recordId: id,
      payload,
      villageId,
      deviceId: 'worker',
      createdAt: nowIso(),
    });

    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

async function handleSolarSessions(request, env, url) {
  const villageId = url.searchParams.get('villageId') || 'default-village';
  const documents = await fetchCollection(env, 'solar_sessions', villageId, {}, { startTime: -1 });
  return jsonResponse({ items: documents });
}

async function handleSolarStart(request, env, url) {
  const villageId = url.searchParams.get('villageId') || 'default-village';
  const body = await request.json();
  const payload = {
    id: body.id || crypto.randomUUID(),
    ...normalizeSolarSession({
      ...body,
      startTime: body.startTime || nowIso(),
      endTime: null,
    }),
    createdAt: body.createdAt || nowIso(),
    updatedAt: body.updatedAt || nowIso(),
    revision: asNumber(body.revision, 1),
  };

  await persistMutation(env, {
    id: crypto.randomUUID(),
    kind: 'solarSession',
    action: 'upsert',
    recordId: payload.id,
    payload,
    villageId,
    deviceId: body.deviceId || 'worker',
    createdAt: nowIso(),
  });

  return jsonResponse({ item: payload }, 201);
}

async function handleSolarStop(request, env, url) {
  const villageId = url.searchParams.get('villageId') || 'default-village';
  const body = await request.json();
  const session = await fetchSingle(env, 'solar_sessions', villageId, body.id);
  if (!session) {
    return jsonResponse({ error: 'Solar session not found' }, 404);
  }

  const payload = {
    ...session,
    endTime: body.endTime || nowIso(),
    updatedAt: nowIso(),
    revision: asNumber(session.revision, 0) + 1,
  };

  await persistMutation(env, {
    id: crypto.randomUUID(),
    kind: 'solarSession',
    action: 'upsert',
    recordId: session.id,
    payload,
    villageId,
    deviceId: body.deviceId || 'worker',
    createdAt: nowIso(),
  });

  return jsonResponse({ item: payload });
}

async function handleUsage(request, env, url) {
  const villageId = url.searchParams.get('villageId') || 'default-village';

  if (request.method === 'GET') {
    const documents = await fetchCollection(env, 'usage_records', villageId);
    return jsonResponse({ items: documents });
  }

  if (request.method === 'POST') {
    const body = await request.json();
    const payload = {
      id: body.id || crypto.randomUUID(),
      ...normalizeUsage(body),
      createdAt: body.createdAt || nowIso(),
      updatedAt: body.updatedAt || nowIso(),
      revision: asNumber(body.revision, 1),
    };

    await persistMutation(env, {
      id: crypto.randomUUID(),
      kind: 'usage',
      action: 'upsert',
      recordId: payload.id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });

    return jsonResponse({ item: payload }, 201);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

async function handlePayments(request, env, url) {
  const villageId = url.searchParams.get('villageId') || 'default-village';

  if (request.method === 'GET') {
    const documents = await fetchCollection(env, 'payments', villageId);
    return jsonResponse({ items: documents });
  }

  if (request.method === 'POST') {
    const body = await request.json();
    const payload = {
      id: body.id || crypto.randomUUID(),
      ...normalizePayment(body),
      createdAt: body.createdAt || nowIso(),
      updatedAt: body.updatedAt || nowIso(),
      revision: asNumber(body.revision, 1),
    };

    await persistMutation(env, {
      id: crypto.randomUUID(),
      kind: 'payment',
      action: 'upsert',
      recordId: payload.id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });

    return jsonResponse({ item: payload }, 201);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

async function handleReports(env, url) {
  const villageId = url.searchParams.get('villageId') || 'default-village';
  const families = await fetchCollection(env, 'families', villageId);
  const usageRecords = await fetchCollection(env, 'usage_records', villageId);
  const payments = await fetchCollection(env, 'payments', villageId);
  const rate = asNumber(url.searchParams.get('rate'), 20);

  const pathname = url.pathname;

  if (pathname === '/reports/daily') {
    const items = usageRecords.map((record) => ({
      date: record.createdAt?.slice(0, 10),
      unitsConsumed: asNumber(record.unitsConsumed, 0),
      hoursUsed: asNumber(record.hoursUsed, 0),
    }));
    return jsonResponse({ items });
  }

  if (pathname === '/reports/monthly') {
    const month = url.searchParams.get('month') || nowIso().slice(0, 7);
    const monthlyUsage = usageRecords.filter((record) => String(record.createdAt || '').slice(0, 7) === month);
    const monthlyPayments = payments.filter((record) => String(record.createdAt || '').slice(0, 7) === month);
    return jsonResponse({
      month,
      usageUnits: monthlyUsage.reduce((sum, record) => sum + asNumber(record.unitsConsumed, 0), 0),
      billedAmount: monthlyUsage.reduce((sum, record) => sum + asNumber(record.unitsConsumed, 0) * rate, 0),
      paidAmount: monthlyPayments.reduce((sum, record) => sum + asNumber(record.amount, 0), 0),
    });
  }

  if (pathname === '/reports/outstanding') {
    const items = families.map((family) => {
      const billed = usageRecords
        .filter((record) => record.familyId === family.id)
        .reduce((sum, record) => sum + asNumber(record.unitsConsumed, 0) * rate, 0);
      const paid = payments
        .filter((record) => record.familyId === family.id)
        .reduce((sum, record) => sum + asNumber(record.amount, 0), 0);
      return {
        familyId: family.id,
        headName: family.headName,
        outstanding: Math.max(billed - paid, 0),
      };
    });
    return jsonResponse({ items });
  }

  return jsonResponse({ error: 'Report not found' }, 404);
}

function validateMutation(mutation) {
  if (!mutation || typeof mutation !== 'object') return false;
  if (!mutation.id || !mutation.kind || !mutation.recordId) return false;
  return ['family', 'usage', 'payment', 'solarSession', 'setting'].includes(mutation.kind);
}

async function pullChanges(env, villageId, since) {
  const result = await mongoAction(env, 'find', {
    collection: 'sync_events',
    filter: {
      villageId,
      sequence: { $gt: since },
    },
    sort: { sequence: 1 },
    limit: 500,
  });

  return Array.isArray(result?.documents) ? result.documents : [];
}

async function handlePush(request, env) {
  const body = await request.json();
  const villageId = body.villageId || 'default-village';
  const mutations = Array.isArray(body.mutations) ? body.mutations.filter(validateMutation) : [];
  const acceptedIds = [];
  let lastSequence = asNumber(body.cursor, 0);

  for (const mutation of mutations) {
    const { sequence } = await persistMutation(env, mutation);
    lastSequence = sequence;
    acceptedIds.push(mutation.id);
  }

  return jsonResponse({ acceptedIds, cursor: lastSequence });
}

async function handlePull(url, env) {
  const villageId = url.searchParams.get('villageId') || 'default-village';
  const since = asNumber(url.searchParams.get('since'), 0);
  const changes = await pullChanges(env, villageId, since);
  const cursor = changes.length ? changes[changes.length - 1].sequence : since;
  return jsonResponse({ changes, cursor });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: jsonHeaders });
    }

    if (env.SYNC_TOKEN) {
      const token = request.headers.get('x-sync-token');
      if (token !== env.SYNC_TOKEN) {
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }
    }

    const url = new URL(request.url);

    try {
      if (url.pathname === '/health') {
        return jsonResponse({ ok: true, service: 'suryagrid-worker' });
      }

      if (url.pathname === '/auth/login' && request.method === 'POST') {
        return await handleMockLogin(request);
      }

      if (url.pathname === '/families') {
        return await handleFamilies(request, env, url);
      }

      if (url.pathname.startsWith('/families/')) {
        const id = url.pathname.split('/')[2];
        return await handleFamilyById(request, env, url, id);
      }

      if (url.pathname === '/solar/start' && request.method === 'POST') {
        return await handleSolarStart(request, env, url);
      }

      if (url.pathname === '/solar/stop' && request.method === 'POST') {
        return await handleSolarStop(request, env, url);
      }

      if (url.pathname === '/solar/sessions' && request.method === 'GET') {
        return await handleSolarSessions(request, env, url);
      }

      if (url.pathname === '/usage') {
        return await handleUsage(request, env, url);
      }

      if (url.pathname === '/payments') {
        return await handlePayments(request, env, url);
      }

      if (url.pathname.startsWith('/reports/')) {
        return await handleReports(env, url);
      }

      if (url.pathname === '/sync/push' && request.method === 'POST') {
        return await handlePush(request, env);
      }

      if (url.pathname === '/sync/pull' && request.method === 'GET') {
        return await handlePull(url, env);
      }
    } catch (error) {
      return jsonResponse({ error: error.message || 'Worker request failed' }, 500);
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};
