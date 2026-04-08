import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { MongoClient } from 'mongodb';

const app = new Hono();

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

function sanitizeDocument(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeDocument);
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  if (typeof value.toHexString === 'function') {
    return value.toHexString();
  }

  const next = {};
  for (const [key, entry] of Object.entries(value)) {
    if (key === '_id') continue;
    next[key] = sanitizeDocument(entry);
  }
  return next;
}

function buildVillageId(c) {
  return c.req.query('villageId') || c.get('jsonBody')?.villageId || 'default-village';
}

function normalizeFamily(payload = {}) {
  return {
    headName: payload.headName || '',
    phoneNumber: payload.phoneNumber || '',
    houseNumber: payload.houseNumber || '',
    connectionType: payload.connectionType === 'PREMIUM' ? 'PREMIUM' : 'BASIC',
    active: payload.active !== undefined ? Boolean(payload.active) : true,
  };
}

function normalizeSolarSession(payload = {}) {
  return {
    startTime: recordTimestamp(payload.startTime, nowIso()),
    endTime: payload.endTime ? recordTimestamp(payload.endTime, null) : null,
    operatorId: payload.operatorId || 'operator-local',
    note: payload.note || '',
  };
}

function normalizeUsage(payload = {}) {
  return {
    familyId: payload.familyId || '',
    solarSessionId: payload.solarSessionId || '',
    unitsConsumed: asNumber(payload.unitsConsumed, 0),
    hoursUsed: asNumber(payload.hoursUsed, 0),
    note: payload.note || '',
  };
}

function normalizePayment(payload = {}) {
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

async function withDb(env, callback) {
  if (!env.MONGODB_URI) {
    throw new Error('Missing MONGODB_URI secret');
  }

  if (!env.MONGODB_DATABASE) {
    throw new Error('Missing MONGODB_DATABASE secret');
  }

  const client = new MongoClient(env.MONGODB_URI);

  try {
    await client.connect();
    const db = client.db(env.MONGODB_DATABASE);
    return await callback(db);
  } finally {
    await client.close();
  }
}

async function getNextSequence(db, villageId) {
  const result = await db.collection('sync_counters').findOneAndUpdate(
    { villageId },
    { $inc: { sequence: 1 }, $setOnInsert: { villageId } },
    { upsert: true, returnDocument: 'after' }
  );

  return asNumber(result?.sequence || result?.value?.sequence, 0);
}

async function insertSyncEvent(db, villageId, event) {
  await db.collection('sync_events').insertOne({
    ...event,
    villageId,
    createdAt: event.createdAt || nowIso(),
  });
}

async function writeRecord(db, { kind, recordId, payload, villageId, deviceId, action = 'upsert' }) {
  const collection = collectionForKind(kind);
  if (!collection) {
    throw new Error(`Unsupported kind: ${kind}`);
  }

  if (kind === 'setting') {
    const updatedAt = recordTimestamp(payload.updatedAt, nowIso());
    const revision = asNumber(payload.revision, 0);
    await db.collection(collection).updateOne(
      { villageId, key: recordId },
      {
        $set: {
          villageId,
          key: recordId,
          value: payload.value,
          updatedAt,
          revision,
          deviceId,
        },
      },
      { upsert: true }
    );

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

  await db.collection(collection).updateOne({ villageId, id: recordId }, { $set: record }, { upsert: true });

  return {
    kind,
    record,
    deviceId,
  };
}

async function persistMutation(db, mutation) {
  const villageId = mutation.villageId || 'default-village';
  const sequence = await getNextSequence(db, villageId);
  const event = await writeRecord(db, {
    kind: mutation.kind,
    recordId: mutation.recordId,
    payload: mutation.payload || {},
    villageId,
    deviceId: mutation.deviceId || 'device-local',
    action: mutation.action || 'upsert',
  });

  await insertSyncEvent(db, villageId, {
    ...event,
    sequence,
    createdAt: mutation.createdAt || nowIso(),
  });

  return { sequence, event };
}

async function fetchCollection(db, collection, villageId, filter = {}, sort = { updatedAt: -1 }) {
  const documents = await db
    .collection(collection)
    .find({ villageId, ...filter })
    .sort(sort)
    .limit(500)
    .toArray();
  return documents.map((item) => sanitizeDocument(item));
}

async function fetchSingle(db, collection, villageId, id) {
  const document = await db.collection(collection).findOne({ villageId, id });
  return document ? sanitizeDocument(document) : null;
}

function validateMutation(mutation) {
  if (!mutation || typeof mutation !== 'object') return false;
  if (!mutation.id || !mutation.kind || !mutation.recordId) return false;
  return ['family', 'usage', 'payment', 'solarSession', 'setting'].includes(mutation.kind);
}

app.use('*', cors({
  origin: '*',
  allowHeaders: ['Content-Type', 'x-sync-token'],
  allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
}));

app.use('*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    try {
      const body = await c.req.json();
      c.set('jsonBody', body);
    } catch {
      c.set('jsonBody', {});
    }
  } else {
    c.set('jsonBody', {});
  }

  if (!['/health', '/auth/login'].includes(c.req.path) && c.env.SYNC_TOKEN) {
    const token = c.req.header('x-sync-token');
    if (token !== c.env.SYNC_TOKEN) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
  }

  return next();
});

app.get('/health', async (c) => {
  return withDb(c.env, async (db) => {
    await db.command({ ping: 1 });
    return c.json({ ok: true, service: 'suryagrid-worker-api' });
  });
});

app.post('/auth/login', async (c) => {
  const body = c.get('jsonBody');
  const phoneNumber = body.phoneNumber || '';
  return c.json({
    token: `mock-${phoneNumber || 'operator'}`,
    operator: {
      id: `operator-${phoneNumber || 'local'}`,
      name: 'Village Operator',
      phoneNumber,
    },
  });
});

app.get('/families', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const items = await fetchCollection(db, 'families', villageId);
    return c.json({ items });
  });
});

app.post('/families', async (c) => {
  return withDb(c.env, async (db) => {
    const body = c.get('jsonBody');
    const villageId = buildVillageId(c);
    const payload = {
      id: body.id || crypto.randomUUID(),
      ...normalizeFamily(body),
      createdAt: body.createdAt || nowIso(),
      updatedAt: body.updatedAt || nowIso(),
      revision: asNumber(body.revision, 1),
    };
    await persistMutation(db, {
      id: crypto.randomUUID(),
      kind: 'family',
      action: 'upsert',
      recordId: payload.id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });
    return c.json({ item: payload }, 201);
  });
});

app.patch('/families/:id', async (c) => {
  return withDb(c.env, async (db) => {
    const body = c.get('jsonBody');
    const villageId = buildVillageId(c);
    const current = await fetchSingle(db, 'families', villageId, c.req.param('id'));
    if (!current) return c.json({ error: 'Family not found' }, 404);

    const payload = {
      ...current,
      ...normalizeFamily({ ...current, ...body }),
      updatedAt: nowIso(),
      revision: asNumber(current.revision, 0) + 1,
    };
    await persistMutation(db, {
      id: crypto.randomUUID(),
      kind: 'family',
      action: 'upsert',
      recordId: c.req.param('id'),
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });
    return c.json({ item: payload });
  });
});

app.delete('/families/:id', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const current = await fetchSingle(db, 'families', villageId, c.req.param('id'));
    if (!current) return c.json({ error: 'Family not found' }, 404);

    const payload = {
      ...current,
      deletedAt: nowIso(),
      updatedAt: nowIso(),
      revision: asNumber(current.revision, 0) + 1,
    };
    await persistMutation(db, {
      id: crypto.randomUUID(),
      kind: 'family',
      action: 'delete',
      recordId: c.req.param('id'),
      payload,
      villageId,
      deviceId: 'worker',
      createdAt: nowIso(),
    });
    return c.json({ ok: true });
  });
});

app.post('/solar/start', async (c) => {
  return withDb(c.env, async (db) => {
    const body = c.get('jsonBody');
    const villageId = buildVillageId(c);
    const payload = {
      id: body.id || crypto.randomUUID(),
      ...normalizeSolarSession({ ...body, startTime: body.startTime || nowIso(), endTime: null }),
      createdAt: body.createdAt || nowIso(),
      updatedAt: body.updatedAt || nowIso(),
      revision: asNumber(body.revision, 1),
    };
    await persistMutation(db, {
      id: crypto.randomUUID(),
      kind: 'solarSession',
      action: 'upsert',
      recordId: payload.id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });
    return c.json({ item: payload }, 201);
  });
});

app.post('/solar/stop', async (c) => {
  return withDb(c.env, async (db) => {
    const body = c.get('jsonBody');
    const villageId = buildVillageId(c);
    const session = await fetchSingle(db, 'solar_sessions', villageId, body.id);
    if (!session) return c.json({ error: 'Solar session not found' }, 404);

    const payload = {
      ...session,
      endTime: body.endTime || nowIso(),
      updatedAt: nowIso(),
      revision: asNumber(session.revision, 0) + 1,
    };
    await persistMutation(db, {
      id: crypto.randomUUID(),
      kind: 'solarSession',
      action: 'upsert',
      recordId: session.id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });
    return c.json({ item: payload });
  });
});

app.get('/solar/sessions', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const items = await fetchCollection(db, 'solar_sessions', villageId, {}, { startTime: -1 });
    return c.json({ items });
  });
});

app.get('/usage', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const items = await fetchCollection(db, 'usage_records', villageId);
    return c.json({ items });
  });
});

app.post('/usage', async (c) => {
  return withDb(c.env, async (db) => {
    const body = c.get('jsonBody');
    const villageId = buildVillageId(c);
    const payload = {
      id: body.id || crypto.randomUUID(),
      ...normalizeUsage(body),
      createdAt: body.createdAt || nowIso(),
      updatedAt: body.updatedAt || nowIso(),
      revision: asNumber(body.revision, 1),
    };
    await persistMutation(db, {
      id: crypto.randomUUID(),
      kind: 'usage',
      action: 'upsert',
      recordId: payload.id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });
    return c.json({ item: payload }, 201);
  });
});

app.get('/payments', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const items = await fetchCollection(db, 'payments', villageId);
    return c.json({ items });
  });
});

app.post('/payments', async (c) => {
  return withDb(c.env, async (db) => {
    const body = c.get('jsonBody');
    const villageId = buildVillageId(c);
    const payload = {
      id: body.id || crypto.randomUUID(),
      ...normalizePayment(body),
      createdAt: body.createdAt || nowIso(),
      updatedAt: body.updatedAt || nowIso(),
      revision: asNumber(body.revision, 1),
    };
    await persistMutation(db, {
      id: crypto.randomUUID(),
      kind: 'payment',
      action: 'upsert',
      recordId: payload.id,
      payload,
      villageId,
      deviceId: body.deviceId || 'worker',
      createdAt: nowIso(),
    });
    return c.json({ item: payload }, 201);
  });
});

app.get('/reports/daily', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const items = await fetchCollection(db, 'usage_records', villageId);
    return c.json({
      items: items.map((record) => ({
        date: record.createdAt?.slice(0, 10),
        unitsConsumed: asNumber(record.unitsConsumed, 0),
        hoursUsed: asNumber(record.hoursUsed, 0),
      })),
    });
  });
});

app.get('/reports/monthly', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const month = c.req.query('month') || nowIso().slice(0, 7);
    const rate = asNumber(c.req.query('rate'), 20);
    const usageItems = (await fetchCollection(db, 'usage_records', villageId)).filter((record) => String(record.createdAt || '').slice(0, 7) === month);
    const paymentItems = (await fetchCollection(db, 'payments', villageId)).filter((record) => String(record.createdAt || '').slice(0, 7) === month);
    return c.json({
      month,
      usageUnits: usageItems.reduce((sum, record) => sum + asNumber(record.unitsConsumed, 0), 0),
      billedAmount: usageItems.reduce((sum, record) => sum + asNumber(record.unitsConsumed, 0) * rate, 0),
      paidAmount: paymentItems.reduce((sum, record) => sum + asNumber(record.amount, 0), 0),
    });
  });
});

app.get('/reports/outstanding', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const rate = asNumber(c.req.query('rate'), 20);
    const families = await fetchCollection(db, 'families', villageId);
    const usageItems = await fetchCollection(db, 'usage_records', villageId);
    const paymentItems = await fetchCollection(db, 'payments', villageId);
    const items = families.map((family) => {
      const billed = usageItems
        .filter((record) => record.familyId === family.id)
        .reduce((sum, record) => sum + asNumber(record.unitsConsumed, 0) * rate, 0);
      const paid = paymentItems
        .filter((record) => record.familyId === family.id)
        .reduce((sum, record) => sum + asNumber(record.amount, 0), 0);
      return {
        familyId: family.id,
        headName: family.headName,
        outstanding: Math.max(billed - paid, 0),
      };
    });
    return c.json({ items });
  });
});

app.post('/sync/push', async (c) => {
  return withDb(c.env, async (db) => {
    const body = c.get('jsonBody');
    const mutations = Array.isArray(body.mutations) ? body.mutations.filter(validateMutation) : [];
    const acceptedIds = [];
    let lastSequence = asNumber(body.cursor, 0);

    for (const mutation of mutations) {
      const { sequence } = await persistMutation(db, mutation);
      lastSequence = sequence;
      acceptedIds.push(mutation.id);
    }

    return c.json({ acceptedIds, cursor: lastSequence });
  });
});

app.get('/sync/pull', async (c) => {
  return withDb(c.env, async (db) => {
    const villageId = buildVillageId(c);
    const since = asNumber(c.req.query('since'), 0);
    const changes = await db
      .collection('sync_events')
      .find({ villageId, sequence: { $gt: since } })
      .sort({ sequence: 1 })
      .limit(500)
      .toArray();
    const safeChanges = changes.map((item) => sanitizeDocument(item));
    const cursor = safeChanges.length ? asNumber(safeChanges[safeChanges.length - 1].sequence, since) : since;
    return c.json({ changes: safeChanges, cursor });
  });
});

app.onError((error, c) => {
  return c.json({ error: error.message || 'Worker API error' }, 500);
});

export default app;
