import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { MongoClient } from 'mongodb';

const PORT = Number(process.env.PORT || 8788);
const MONGODB_URI = process.env.MONGODB_URI || '';
const MONGODB_DATABASE = process.env.MONGODB_DATABASE || 'suryagrid';
const SYNC_TOKEN = process.env.SYNC_TOKEN || '';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

if (!MONGODB_URI) {
  throw new Error('Missing MONGODB_URI in backend environment');
}

const mongoClient = new MongoClient(MONGODB_URI);
await mongoClient.connect();
const db = mongoClient.db(MONGODB_DATABASE);

const app = express();
app.use(cors({ origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN, credentials: false }));
app.use(express.json({ limit: '1mb' }));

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

function publicRoute(pathname) {
  return pathname === '/health' || pathname === '/auth/login';
}

function authMiddleware(req, res, next) {
  if (!SYNC_TOKEN || publicRoute(req.path)) {
    next();
    return;
  }

  const token = req.get('x-sync-token');
  if (token !== SYNC_TOKEN) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  next();
}

app.use(authMiddleware);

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

async function getNextSequence(villageId) {
  const result = await db.collection('sync_counters').findOneAndUpdate(
    { villageId },
    { $inc: { sequence: 1 }, $setOnInsert: { villageId, sequence: 0 } },
    { upsert: true, returnDocument: 'after' }
  );
  return asNumber(result?.sequence || result?.value?.sequence, 0);
}

async function insertSyncEvent(villageId, event) {
  await db.collection('sync_events').insertOne({
    ...event,
    villageId,
    createdAt: event.createdAt || nowIso(),
  });
}

async function writeRecord({ kind, recordId, payload, villageId, deviceId, action = 'upsert' }) {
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

async function persistMutation(mutation) {
  const villageId = mutation.villageId || 'default-village';
  const sequence = await getNextSequence(villageId);
  const event = await writeRecord({
    kind: mutation.kind,
    recordId: mutation.recordId,
    payload: mutation.payload || {},
    villageId,
    deviceId: mutation.deviceId || 'device-local',
    action: mutation.action || 'upsert',
  });

  await insertSyncEvent(villageId, {
    ...event,
    sequence,
    createdAt: mutation.createdAt || nowIso(),
  });

  return { sequence, event };
}

function buildVillageId(req) {
  return req.query.villageId || req.body?.villageId || 'default-village';
}

async function fetchCollection(collection, villageId, filter = {}, sort = { updatedAt: -1 }) {
  return db
    .collection(collection)
    .find({ villageId, ...filter })
    .sort(sort)
    .limit(500)
    .toArray();
}

async function fetchSingle(collection, villageId, id) {
  return db.collection(collection).findOne({ villageId, id });
}

app.get('/health', async (_req, res) => {
  try {
    await db.command({ ping: 1 });
    res.json({ ok: true, service: 'suryagrid-backend' });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Mongo ping failed' });
  }
});

app.post('/auth/login', async (req, res) => {
  const phoneNumber = req.body?.phoneNumber || '';
  res.json({
    token: `mock-${phoneNumber || 'operator'}`,
    operator: {
      id: `operator-${phoneNumber || 'local'}`,
      name: 'Village Operator',
      phoneNumber,
    },
  });
});

app.get('/families', async (req, res) => {
  const villageId = buildVillageId(req);
  const items = await fetchCollection('families', villageId);
  res.json({ items });
});

app.post('/families', async (req, res) => {
  const villageId = buildVillageId(req);
  const body = req.body || {};
  const payload = {
    id: body.id || crypto.randomUUID(),
    ...normalizeFamily(body),
    createdAt: body.createdAt || nowIso(),
    updatedAt: body.updatedAt || nowIso(),
    revision: asNumber(body.revision, 1),
  };
  await persistMutation({
    id: crypto.randomUUID(),
    kind: 'family',
    action: 'upsert',
    recordId: payload.id,
    payload,
    villageId,
    deviceId: body.deviceId || 'backend',
    createdAt: nowIso(),
  });
  res.status(201).json({ item: payload });
});

app.patch('/families/:id', async (req, res) => {
  const villageId = buildVillageId(req);
  const current = await fetchSingle('families', villageId, req.params.id);
  if (!current) {
    res.status(404).json({ error: 'Family not found' });
    return;
  }

  const payload = {
    ...current,
    ...normalizeFamily({ ...current, ...req.body }),
    updatedAt: nowIso(),
    revision: asNumber(current.revision, 0) + 1,
  };
  await persistMutation({
    id: crypto.randomUUID(),
    kind: 'family',
    action: 'upsert',
    recordId: req.params.id,
    payload,
    villageId,
    deviceId: req.body?.deviceId || 'backend',
    createdAt: nowIso(),
  });
  res.json({ item: payload });
});

app.delete('/families/:id', async (req, res) => {
  const villageId = buildVillageId(req);
  const current = await fetchSingle('families', villageId, req.params.id);
  if (!current) {
    res.status(404).json({ error: 'Family not found' });
    return;
  }

  const payload = {
    ...current,
    deletedAt: nowIso(),
    updatedAt: nowIso(),
    revision: asNumber(current.revision, 0) + 1,
  };
  await persistMutation({
    id: crypto.randomUUID(),
    kind: 'family',
    action: 'delete',
    recordId: req.params.id,
    payload,
    villageId,
    deviceId: 'backend',
    createdAt: nowIso(),
  });
  res.json({ ok: true });
});

app.post('/solar/start', async (req, res) => {
  const villageId = buildVillageId(req);
  const body = req.body || {};
  const payload = {
    id: body.id || crypto.randomUUID(),
    ...normalizeSolarSession({ ...body, startTime: body.startTime || nowIso(), endTime: null }),
    createdAt: body.createdAt || nowIso(),
    updatedAt: body.updatedAt || nowIso(),
    revision: asNumber(body.revision, 1),
  };
  await persistMutation({
    id: crypto.randomUUID(),
    kind: 'solarSession',
    action: 'upsert',
    recordId: payload.id,
    payload,
    villageId,
    deviceId: body.deviceId || 'backend',
    createdAt: nowIso(),
  });
  res.status(201).json({ item: payload });
});

app.post('/solar/stop', async (req, res) => {
  const villageId = buildVillageId(req);
  const body = req.body || {};
  const session = await fetchSingle('solar_sessions', villageId, body.id);
  if (!session) {
    res.status(404).json({ error: 'Solar session not found' });
    return;
  }

  const payload = {
    ...session,
    endTime: body.endTime || nowIso(),
    updatedAt: nowIso(),
    revision: asNumber(session.revision, 0) + 1,
  };
  await persistMutation({
    id: crypto.randomUUID(),
    kind: 'solarSession',
    action: 'upsert',
    recordId: session.id,
    payload,
    villageId,
    deviceId: body.deviceId || 'backend',
    createdAt: nowIso(),
  });
  res.json({ item: payload });
});

app.get('/solar/sessions', async (req, res) => {
  const villageId = buildVillageId(req);
  const items = await fetchCollection('solar_sessions', villageId, {}, { startTime: -1 });
  res.json({ items });
});

app.get('/usage', async (req, res) => {
  const villageId = buildVillageId(req);
  const items = await fetchCollection('usage_records', villageId);
  res.json({ items });
});

app.post('/usage', async (req, res) => {
  const villageId = buildVillageId(req);
  const body = req.body || {};
  const payload = {
    id: body.id || crypto.randomUUID(),
    ...normalizeUsage(body),
    createdAt: body.createdAt || nowIso(),
    updatedAt: body.updatedAt || nowIso(),
    revision: asNumber(body.revision, 1),
  };
  await persistMutation({
    id: crypto.randomUUID(),
    kind: 'usage',
    action: 'upsert',
    recordId: payload.id,
    payload,
    villageId,
    deviceId: body.deviceId || 'backend',
    createdAt: nowIso(),
  });
  res.status(201).json({ item: payload });
});

app.get('/payments', async (req, res) => {
  const villageId = buildVillageId(req);
  const items = await fetchCollection('payments', villageId);
  res.json({ items });
});

app.post('/payments', async (req, res) => {
  const villageId = buildVillageId(req);
  const body = req.body || {};
  const payload = {
    id: body.id || crypto.randomUUID(),
    ...normalizePayment(body),
    createdAt: body.createdAt || nowIso(),
    updatedAt: body.updatedAt || nowIso(),
    revision: asNumber(body.revision, 1),
  };
  await persistMutation({
    id: crypto.randomUUID(),
    kind: 'payment',
    action: 'upsert',
    recordId: payload.id,
    payload,
    villageId,
    deviceId: body.deviceId || 'backend',
    createdAt: nowIso(),
  });
  res.status(201).json({ item: payload });
});

app.get('/reports/daily', async (req, res) => {
  const villageId = buildVillageId(req);
  const items = await fetchCollection('usage_records', villageId);
  res.json({
    items: items.map((record) => ({
      date: record.createdAt?.slice(0, 10),
      unitsConsumed: asNumber(record.unitsConsumed, 0),
      hoursUsed: asNumber(record.hoursUsed, 0),
    })),
  });
});

app.get('/reports/monthly', async (req, res) => {
  const villageId = buildVillageId(req);
  const month = req.query.month || nowIso().slice(0, 7);
  const rate = asNumber(req.query.rate, 20);
  const usageItems = (await fetchCollection('usage_records', villageId)).filter((record) => String(record.createdAt || '').slice(0, 7) === month);
  const paymentItems = (await fetchCollection('payments', villageId)).filter((record) => String(record.createdAt || '').slice(0, 7) === month);
  res.json({
    month,
    usageUnits: usageItems.reduce((sum, record) => sum + asNumber(record.unitsConsumed, 0), 0),
    billedAmount: usageItems.reduce((sum, record) => sum + asNumber(record.unitsConsumed, 0) * rate, 0),
    paidAmount: paymentItems.reduce((sum, record) => sum + asNumber(record.amount, 0), 0),
  });
});

app.get('/reports/outstanding', async (req, res) => {
  const villageId = buildVillageId(req);
  const rate = asNumber(req.query.rate, 20);
  const families = await fetchCollection('families', villageId);
  const usageItems = await fetchCollection('usage_records', villageId);
  const paymentItems = await fetchCollection('payments', villageId);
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
  res.json({ items });
});

function validateMutation(mutation) {
  if (!mutation || typeof mutation !== 'object') return false;
  if (!mutation.id || !mutation.kind || !mutation.recordId) return false;
  return ['family', 'usage', 'payment', 'solarSession', 'setting'].includes(mutation.kind);
}

app.post('/sync/push', async (req, res) => {
  const body = req.body || {};
  const mutations = Array.isArray(body.mutations) ? body.mutations.filter(validateMutation) : [];
  const acceptedIds = [];
  let lastSequence = asNumber(body.cursor, 0);

  for (const mutation of mutations) {
    const { sequence } = await persistMutation(mutation);
    lastSequence = sequence;
    acceptedIds.push(mutation.id);
  }

  res.json({ acceptedIds, cursor: lastSequence });
});

app.get('/sync/pull', async (req, res) => {
  const villageId = buildVillageId(req);
  const since = asNumber(req.query.since, 0);
  const changes = await db
    .collection('sync_events')
    .find({ villageId, sequence: { $gt: since } })
    .sort({ sequence: 1 })
    .limit(500)
    .toArray();
  const cursor = changes.length ? asNumber(changes[changes.length - 1].sequence, since) : since;
  res.json({ changes, cursor });
});

app.use((error, _req, res, _next) => {
  res.status(500).json({ error: error.message || 'Server error' });
});

app.listen(PORT, () => {
  console.log(`SuryaGrid backend listening on http://localhost:${PORT}`);
});
