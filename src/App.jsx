import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppBar,
  Box,
  Container,
  Fab,
  Paper,
  Stack,
  Switch,
  Toolbar,
  Typography,
} from '@mui/material';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AppIcon,
  DesignSystemShowcase,
  VillageBottomNav,
  VillageButton,
  VillageCard,
  VillageDataTable,
  VillageDonutChart,
  VillageMetricCard,
  VillageMiniBarChart,
  VillageSearchField,
  VillageSegmentedToggle,
  VillageSettingRow,
  VillageStatusPill,
  VillageTrendChart,
  VillageSelectField,
  VillageTextField,
} from './components/ui/index.js';
import { createTranslator } from './lib/i18n.js';
import {
  createFormatters,
  currentMonthKey,
  DEFAULT_LOCALE,
  formatDate,
  formatDateTime,
  formatHours,
  monthFromValue,
  parseNumber,
  uid,
} from './lib/helpers.js';
import { createEmptyState, loadState, nextRecordRevision, saveState } from './lib/offlineStore.js';
import { applyRemoteChanges, buildMutation, loginWithWorker, syncWithServer } from './lib/sync.js';

const PRIMARY_NAV_ITEMS = [
  { value: '/', match: '/', labelKey: 'nav.dashboard', icon: 'home' },
  { value: '/families', match: '/families', labelKey: 'nav.families', icon: 'families' },
  { value: '/usage/history', match: '/usage', labelKey: 'nav.usage', icon: 'usage' },
  { value: '/payments/history', match: '/payments', labelKey: 'nav.payments', icon: 'payments' },
];

function visibleRecords(items) {
  return items.filter((item) => !item.deletedAt);
}

function sortNewest(items, valueKey = 'updatedAt') {
  return [...items].sort((left, right) => new Date(right[valueKey] || 0).getTime() - new Date(left[valueKey] || 0).getTime());
}

function upsertById(items, record) {
  const index = items.findIndex((item) => item.id === record.id);
  if (index === -1) {
    return [...items, record];
  }

  const next = [...items];
  next[index] = { ...items[index], ...record };
  return next;
}

function statusTone(status) {
  if (status === 'error') return 'error';
  if (status === 'syncing') return 'warning';
  if (status === 'offline') return 'neutral';
  return 'success';
}

function getSyncLabel(sync, t) {
  if (sync.status === 'syncing') return t('sync.syncing');
  if (sync.status === 'offline') return t('sync.offline');
  if (sync.status === 'error') return t('sync.error');
  return t('sync.idle');
}

function markPending(record) {
  return {
    ...record,
    syncStatus: 'pending',
  };
}

function getActiveSolarSession(sessions) {
  return sortNewest(visibleRecords(sessions), 'startTime').find((session) => !session.endTime) || null;
}

function monthMatches(value, month) {
  return monthFromValue(value) === month;
}

function isToday(value) {
  return new Date(value).toDateString() === new Date().toDateString();
}

function familyNameById(families, familyId) {
  return visibleRecords(families).find((family) => family.id === familyId)?.headName || 'Unknown';
}

function recordCurrency(value, formatters) {
  return formatters.currency.format(Number(value || 0));
}

function createFamilyDraft(existing) {
  return {
    id: existing?.id || uid('family'),
    headName: existing?.headName || '',
    phoneNumber: existing?.phoneNumber || '',
    houseNumber: existing?.houseNumber || '',
    connectionType: existing?.connectionType || 'BASIC',
    active: existing?.active !== undefined ? existing.active : true,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: existing?.updatedAt || new Date().toISOString(),
    revision: existing?.revision || 1,
  };
}

function createUsageDraft(existing, state) {
  const activeSession = getActiveSolarSession(state.solarSessions);
  const latestSession = sortNewest(visibleRecords(state.solarSessions), 'startTime')[0] || null;
  return {
    id: existing?.id || uid('usage'),
    familyId: existing?.familyId || visibleRecords(state.families)[0]?.id || '',
    solarSessionId: existing?.solarSessionId || activeSession?.id || latestSession?.id || '',
    hoursUsed: existing?.hoursUsed || 0,
    unitsConsumed: existing?.unitsConsumed || 0,
    note: existing?.note || '',
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: existing?.updatedAt || new Date().toISOString(),
    revision: existing?.revision || 1,
  };
}

function createPaymentDraft(existing, state) {
  return {
    id: existing?.id || uid('payment'),
    familyId: existing?.familyId || visibleRecords(state.families)[0]?.id || '',
    amount: existing?.amount || 0,
    method: existing?.method || 'CASH',
    notes: existing?.notes || '',
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: existing?.updatedAt || new Date().toISOString(),
    revision: existing?.revision || 1,
  };
}

function queueCollectionMutation(previous, collectionKey, kind, record, action = 'upsert') {
  const mutation = buildMutation(kind, action, record, previous.meta);
  return {
    ...previous,
    [collectionKey]: upsertById(previous[collectionKey], markPending(record)),
    sync: {
      ...previous.sync,
      status: navigator.onLine ? 'idle' : 'offline',
      lastError: null,
      pendingMutations: [...previous.sync.pendingMutations, mutation],
    },
  };
}

function queueDeleteMutation(previous, collectionKey, kind, record) {
  const updated = {
    ...record,
    deletedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    revision: nextRecordRevision(record),
  };
  return queueCollectionMutation(previous, collectionKey, kind, updated, 'delete');
}

function queueSettingMutation(previous, key, value) {
  const nextRevision = Number(previous.settings.rateRevision || 0) + 1;
  const mutation = buildMutation(
    'setting',
    'upsert',
    {
      id: key,
      value,
      revision: nextRevision,
      updatedAt: new Date().toISOString(),
    },
    previous.meta
  );

  return {
    ...previous,
    settings: {
      ...previous.settings,
      [key]: value,
      rateRevision: nextRevision,
    },
    sync: {
      ...previous.sync,
      pendingMutations: [...previous.sync.pendingMutations, mutation],
      status: navigator.onLine ? 'idle' : 'offline',
      lastError: null,
    },
  };
}

function markMutationAccepted(state, acceptedIds) {
  if (!acceptedIds.length) return state;
  const accepted = new Set(acceptedIds);
  const next = {
    ...state,
    families: state.families.map((item) => ({ ...item })),
    solarSessions: state.solarSessions.map((item) => ({ ...item })),
    usageRecords: state.usageRecords.map((item) => ({ ...item })),
    payments: state.payments.map((item) => ({ ...item })),
    sync: {
      ...state.sync,
      pendingMutations: state.sync.pendingMutations.filter((mutation) => !accepted.has(mutation.id)),
    },
  };

  const collectionMap = {
    family: 'families',
    solarSession: 'solarSessions',
    usage: 'usageRecords',
    payment: 'payments',
  };

  for (const mutation of state.sync.pendingMutations) {
    if (!accepted.has(mutation.id)) continue;
    if (mutation.kind === 'setting') continue;

    const collectionKey = collectionMap[mutation.kind];
    if (!collectionKey) continue;
    next[collectionKey] = next[collectionKey].map((record) =>
      record.id === mutation.recordId ? { ...record, syncStatus: 'synced' } : record
    );
  }

  return next;
}

function activityFeed(state, formatters) {
  const usageItems = visibleRecords(state.usageRecords).map((record) => ({
    id: `usage-${record.id}`,
    title: `${familyNameById(state.families, record.familyId)} logged ${record.unitsConsumed} units`,
    subtitle: formatDateTime(record.createdAt, state.settings.locale),
    kind: 'usage',
  }));
  const paymentItems = visibleRecords(state.payments).map((record) => ({
    id: `payment-${record.id}`,
    title: `${familyNameById(state.families, record.familyId)} paid ${recordCurrency(record.amount, formatters)}`,
    subtitle: formatDateTime(record.createdAt, state.settings.locale),
    kind: 'payment',
  }));
  const solarItems = visibleRecords(state.solarSessions).map((session) => ({
    id: `solar-${session.id}`,
    title: session.endTime ? 'Solar session closed' : 'Solar session started',
    subtitle: formatDateTime(session.endTime || session.startTime, state.settings.locale),
    kind: 'solar',
  }));
  return sortNewest([...usageItems, ...paymentItems, ...solarItems], 'subtitle').slice(0, 6);
}

function FormFooter({ onCancel, onSubmit, cancelLabel, submitLabel }) {
  return (
    <Paper
      elevation={8}
      sx={{
        position: 'sticky',
        bottom: 76,
        p: 1.25,
        mt: 'auto',
        borderRadius: 3,
        border: '1px solid',
        borderColor: 'divider',
        backgroundColor: 'rgba(255,255,255,0.98)',
      }}
    >
      <Stack direction="row" spacing={1}>
        <VillageButton tone="secondary" fullWidth onClick={onCancel}>
          {cancelLabel}
        </VillageButton>
        <VillageButton fullWidth onClick={onSubmit}>
          {submitLabel}
        </VillageButton>
      </Stack>
    </Paper>
  );
}

function ScreenLayout({
  title,
  subtitle,
  children,
  topActions,
  floatingAction,
  showNav = true,
  navItems,
  activeNav,
  onNavigate,
}) {
  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: 'background.default' }}>
      <AppBar position="sticky" color="inherit">
        <Toolbar sx={{ alignItems: 'flex-start', py: 1.5 }}>
          <Stack spacing={0.35} sx={{ flex: 1 }}>
            <Typography variant="h5">{title}</Typography>
            {subtitle ? (
              <Typography variant="body2" color="text.secondary">
                {subtitle}
              </Typography>
            ) : null}
          </Stack>
          {topActions || null}
        </Toolbar>
      </AppBar>

      <Container maxWidth="sm" sx={{ px: 2, py: 2.25, pb: showNav ? 12 : 3 }}>
        <Stack spacing={2}>{children}</Stack>
      </Container>

      {floatingAction ? (
        <Fab
          color="primary"
          onClick={floatingAction.onClick}
          variant="extended"
          sx={{
            position: 'fixed',
            right: 'max(calc(50% - 200px), 16px)',
            bottom: showNav ? 88 : 20,
            zIndex: 1300,
          }}
        >
          {floatingAction.label}
        </Fab>
      ) : null}

      {showNav ? (
        <Box
          sx={{
            position: 'fixed',
            bottom: 'max(env(safe-area-inset-bottom), 12px)',
            left: 12,
            right: 12,
            maxWidth: 436,
            mx: 'auto',
            zIndex: 1200,
            pointerEvents: 'none',
          }}
        >
          <Box sx={{ pointerEvents: 'auto' }}>
            <VillageBottomNav items={navItems} active={activeNav} onChange={onNavigate} />
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}

function LoginScreen({ t, locale, setLocale, onLogin, errorMessage, isSubmitting }) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');

  return (
    <ScreenLayout title={t('auth.title')} subtitle={t('auth.subtitle')} showNav={false}>
      <VillageCard>
        <Stack spacing={2}>
          <VillageSegmentedToggle
            value={locale}
            onChange={setLocale}
            options={[
              { value: 'en', label: t('common.english') },
              { value: 'hi', label: t('common.hindi') },
            ]}
          />
          <VillageTextField
            label={t('common.phoneNumber')}
            value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.target.value)}
          />
          <VillageTextField
            label={t('auth.password')}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <VillageButton fullWidth disabled={!phoneNumber || !password || isSubmitting} onClick={() => onLogin(phoneNumber, password)}>
            {t('auth.login')}
          </VillageButton>
          <Typography variant="body2" color="text.secondary">
            {errorMessage || t('auth.helper')}
          </Typography>
        </Stack>
      </VillageCard>
    </ScreenLayout>
  );
}

function DashboardScreen({ state, t, formatters, onNavigate, navItems, onStartSolar, onStopSolar }) {
  const activeSession = getActiveSolarSession(state.solarSessions);
  const todaysUsage = visibleRecords(state.usageRecords).filter((record) => isToday(record.createdAt));
  const todaysPayments = visibleRecords(state.payments).filter((record) => isToday(record.createdAt));
  const activities = activityFeed(state, formatters);

  return (
    <ScreenLayout
      title={t('dashboard.title')}
      subtitle={t('dashboard.subtitle')}
      navItems={navItems}
      activeNav="/"
      onNavigate={onNavigate}
      topActions={(
        <Stack direction="row" spacing={0.5}>
          <VillageButton
            tone="secondary"
            size="small"
            startIcon={<AppIcon name="reports" />}
            onClick={() => onNavigate('/reports')}
            sx={{ minHeight: 40, px: 1.25 }}
          >
            {t('nav.reports')}
          </VillageButton>
          <VillageButton
            tone="secondary"
            size="small"
            startIcon={<AppIcon name="settings" />}
            onClick={() => onNavigate('/settings')}
            sx={{ minHeight: 40, px: 1.25 }}
          >
            {t('nav.settings')}
          </VillageButton>
        </Stack>
      )}
    >
      <Stack spacing={1.5}>
        <VillageMetricCard
          icon={<AppIcon name="solar" color="primary" />}
          label={t('dashboard.solarStatus')}
          value={activeSession ? t('dashboard.openSession') : t('dashboard.sessionClosed')}
          helper={activeSession ? formatDateTime(activeSession.startTime, state.settings.locale) : t('solar.noSession')}
          status={activeSession ? t('common.active') : undefined}
        />
      </Stack>

      <VillageCard title={t('solar.title')}>
        <Stack spacing={1.5}>
          <VillageStatusPill label={activeSession ? t('common.active') : t('common.inactive')} tone={activeSession ? 'success' : 'neutral'} />
          <Typography variant="body2" color="text.secondary">
            {activeSession ? `${t('solar.startedAt')}: ${formatDateTime(activeSession.startTime, state.settings.locale)}` : t('solar.noSession')}
          </Typography>
          {activeSession ? (
            <VillageButton fullWidth tone="destructive" onClick={() => onStopSolar(activeSession)}>
              {t('solar.stopSolar')}
            </VillageButton>
          ) : (
            <VillageButton fullWidth onClick={onStartSolar}>
              {t('solar.startSolar')}
            </VillageButton>
          )}
        </Stack>
      </VillageCard>

      <Stack direction="row" spacing={1.5}>
        <VillageMetricCard
          icon={<AppIcon name="usage" color="primary" />}
          label={t('dashboard.todaysUsage')}
          value={todaysUsage.reduce((sum, item) => sum + Number(item.unitsConsumed || 0), 0)}
        />
        <VillageMetricCard
          icon={<AppIcon name="payments" color="primary" />}
          label={t('dashboard.todaysPayments')}
          value={recordCurrency(todaysPayments.reduce((sum, item) => sum + Number(item.amount || 0), 0), formatters)}
        />
      </Stack>

      <VillageCard title={t('dashboard.recentActivity')}>
        <Stack spacing={1.25}>
          {activities.length ? (
            activities.map((item) => (
              <Paper key={item.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                <Typography variant="subtitle2">{item.title}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {item.subtitle}
                </Typography>
              </Paper>
            ))
          ) : (
            <Typography variant="body2" color="text.secondary">
              {t('dashboard.noActivity')}
            </Typography>
          )}
        </Stack>
      </VillageCard>
    </ScreenLayout>
  );
}

function FamiliesScreen({ state, t, formatters, onNavigate, onToggleFamily, navItems }) {
  const [search, setSearch] = useState('');
  const families = visibleRecords(state.families).filter((family) => {
    const haystack = `${family.headName} ${family.houseNumber} ${family.phoneNumber}`.toLowerCase();
    return haystack.includes(search.toLowerCase());
  });

  return (
    <ScreenLayout
      title={t('families.title')}
      subtitle={t('families.subtitle')}
      navItems={navItems}
      activeNav="/families"
      onNavigate={onNavigate}
      floatingAction={{ label: t('families.addTitle'), onClick: () => onNavigate('/families/new') }}
    >
      <VillageSearchField
        label={t('common.search')}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {families.length ? (
        families.map((family) => {
          const usageTotal = visibleRecords(state.usageRecords)
            .filter((record) => record.familyId === family.id)
            .reduce((sum, record) => sum + Number(record.unitsConsumed || 0) * Number(state.settings.ratePerUnit || 0), 0);
          const paymentTotal = visibleRecords(state.payments)
            .filter((record) => record.familyId === family.id)
            .reduce((sum, record) => sum + Number(record.amount || 0), 0);
          return (
            <VillageCard
              key={family.id}
              title={family.headName}
              subtitle={`${t('families.houseNumber')}: ${family.houseNumber || '-'}`}
              action={<VillageStatusPill label={family.active ? t('common.active') : t('common.inactive')} tone={family.active ? 'success' : 'neutral'} />}
            >
              <Stack spacing={1.25}>
                <Typography variant="body2" color="text.secondary">
                  {family.phoneNumber || t('common.noData')}
                </Typography>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2">{t('families.connectionType')}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {family.connectionType === 'PREMIUM' ? t('families.premium') : t('families.basic')}
                  </Typography>
                </Stack>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2">{t('families.outstanding')}</Typography>
                  <Typography variant="subtitle2">{recordCurrency(Math.max(usageTotal - paymentTotal, 0), formatters)}</Typography>
                </Stack>
                <Stack direction="row" spacing={1}>
                  <VillageButton fullWidth tone="secondary" onClick={() => onNavigate(`/families/${family.id}`)}>
                    {t('families.detailTitle')}
                  </VillageButton>
                  <VillageButton fullWidth tone="secondary" onClick={() => onToggleFamily(family)}>
                    {family.active ? t('families.deactivate') : t('families.activate')}
                  </VillageButton>
                </Stack>
              </Stack>
            </VillageCard>
          );
        })
      ) : (
        <VillageCard title={t('families.title')} subtitle={t('families.noFamilies')} />
      )}
    </ScreenLayout>
  );
}

function FamilyFormScreen({ state, t, onNavigate, onSave, navItems }) {
  const params = useParams();
  const existing = visibleRecords(state.families).find((family) => family.id === params.id) || null;
  const [form, setForm] = useState(() => createFamilyDraft(existing));

  useEffect(() => {
    setForm(createFamilyDraft(existing));
  }, [existing]);

  const isEdit = Boolean(existing);
  const updateField = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <ScreenLayout
      title={isEdit ? t('families.editTitle') : t('families.addTitle')}
      subtitle={t('families.subtitle')}
      navItems={navItems}
      activeNav="/families"
      onNavigate={onNavigate}
    >
      <VillageCard>
        <Stack spacing={2}>
          <VillageTextField
            label={t('families.headName')}
            value={form.headName}
            onChange={(event) => updateField('headName', event.target.value)}
          />
          <VillageTextField
            label={t('common.phoneNumber')}
            value={form.phoneNumber}
            onChange={(event) => updateField('phoneNumber', event.target.value)}
          />
          <VillageTextField
            label={t('families.houseNumber')}
            value={form.houseNumber}
            onChange={(event) => updateField('houseNumber', event.target.value)}
          />
          <VillageSelectField
            label={t('families.connectionType')}
            value={form.connectionType}
            options={[
              { value: 'BASIC', label: t('families.basic') },
              { value: 'PREMIUM', label: t('families.premium') },
            ]}
            onChange={(event) => updateField('connectionType', event.target.value)}
          />
          <VillageSegmentedToggle
            value={form.active ? 'ACTIVE' : 'INACTIVE'}
            onChange={(value) => updateField('active', value === 'ACTIVE')}
            options={[
              { value: 'ACTIVE', label: t('common.active'), tone: 'success' },
              { value: 'INACTIVE', label: t('common.inactive') },
            ]}
          />
        </Stack>
      </VillageCard>
      <FormFooter
        onCancel={() => onNavigate(isEdit ? `/families/${existing.id}` : '/families')}
        onSubmit={() => onSave(existing, form)}
        cancelLabel={t('common.cancel')}
        submitLabel={isEdit ? t('common.save') : t('common.add')}
      />
    </ScreenLayout>
  );
}

function FamilyDetailScreen({ state, t, formatters, onNavigate, navItems }) {
  const params = useParams();
  const family = visibleRecords(state.families).find((item) => item.id === params.id);

  if (!family) {
    return <Navigate to="/families" replace />;
  }

  const usageRecords = sortNewest(visibleRecords(state.usageRecords).filter((record) => record.familyId === family.id), 'createdAt');
  const payments = sortNewest(visibleRecords(state.payments).filter((record) => record.familyId === family.id), 'createdAt');
  const billed = usageRecords.reduce((sum, record) => sum + Number(record.unitsConsumed || 0) * Number(state.settings.ratePerUnit || 0), 0);
  const paid = payments.reduce((sum, record) => sum + Number(record.amount || 0), 0);

  return (
    <ScreenLayout title={family.headName} subtitle={t('families.detailTitle')} navItems={navItems} activeNav="/families" onNavigate={onNavigate}>
      <VillageCard action={<VillageStatusPill label={family.active ? t('common.active') : t('common.inactive')} tone={family.active ? 'success' : 'neutral'} />}>
        <Stack spacing={1}>
          <Typography variant="body2">{t('families.houseNumber')}: {family.houseNumber || '-'}</Typography>
          <Typography variant="body2">{t('common.phoneNumber')}: {family.phoneNumber || '-'}</Typography>
          <Typography variant="body2">{t('families.connectionType')}: {family.connectionType === 'PREMIUM' ? t('families.premium') : t('families.basic')}</Typography>
        </Stack>
      </VillageCard>

      <VillageCard title={t('families.outstanding')}>
        <Stack spacing={0.75}>
          <Typography variant="h4">{recordCurrency(Math.max(billed - paid, 0), formatters)}</Typography>
          <Typography variant="body2" color="text.secondary">
            Billed {recordCurrency(billed, formatters)} · Paid {recordCurrency(paid, formatters)}
          </Typography>
        </Stack>
      </VillageCard>

      <Stack direction="row" spacing={1}>
        <VillageButton fullWidth onClick={() => onNavigate(`/families/${family.id}/edit`)}>{t('common.edit')}</VillageButton>
        <VillageButton fullWidth tone="secondary" onClick={() => onNavigate('/payments/new', { state: { familyId: family.id } })}>
          {t('payments.addPayment')}
        </VillageButton>
      </Stack>
      <VillageButton fullWidth tone="secondary" onClick={() => onNavigate('/usage/new', { state: { familyId: family.id } })}>
        {t('usage.addUsage')}
      </VillageButton>

      <VillageCard title={t('families.usageHistory')}>
        <Stack spacing={1}>
          {usageRecords.length ? usageRecords.slice(0, 5).map((record) => (
            <Paper key={record.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
              <Typography variant="subtitle2">{record.unitsConsumed} units · {record.hoursUsed} h</Typography>
              <Typography variant="body2" color="text.secondary">{formatDateTime(record.createdAt, state.settings.locale)}</Typography>
            </Paper>
          )) : <Typography variant="body2" color="text.secondary">{t('usage.emptyHistory')}</Typography>}
        </Stack>
      </VillageCard>

      <VillageCard title={t('families.paymentHistory')}>
        <Stack spacing={1}>
          {payments.length ? payments.slice(0, 5).map((record) => (
            <Paper key={record.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
              <Typography variant="subtitle2">{recordCurrency(record.amount, formatters)} · {record.method}</Typography>
              <Typography variant="body2" color="text.secondary">{formatDateTime(record.createdAt, state.settings.locale)}</Typography>
            </Paper>
          )) : <Typography variant="body2" color="text.secondary">{t('payments.emptyHistory')}</Typography>}
        </Stack>
      </VillageCard>
    </ScreenLayout>
  );
}

function SolarScreen({ state, t, onNavigate, onStartSolar, onStopSolar, navItems }) {
  const activeSession = getActiveSolarSession(state.solarSessions);
  const recentSessions = sortNewest(visibleRecords(state.solarSessions), 'startTime').slice(0, 6);

  return (
    <ScreenLayout title={t('solar.title')} subtitle={t('solar.subtitle')} navItems={navItems} activeNav="/solar" onNavigate={onNavigate}>
      <VillageCard title={t('solar.currentSession')}>
        <Stack spacing={1.5}>
          <VillageStatusPill label={activeSession ? t('common.active') : t('common.inactive')} tone={activeSession ? 'success' : 'neutral'} />
          <Typography variant="body2" color="text.secondary">
            {activeSession ? `${t('solar.startedAt')}: ${formatDateTime(activeSession.startTime, state.settings.locale)}` : t('solar.noSession')}
          </Typography>
          {activeSession ? (
            <VillageButton fullWidth tone="destructive" onClick={() => onStopSolar(activeSession)}>
              {t('solar.stopSolar')}
            </VillageButton>
          ) : (
            <VillageButton fullWidth onClick={onStartSolar}>
              {t('solar.startSolar')}
            </VillageButton>
          )}
        </Stack>
      </VillageCard>

      <VillageCard title={t('solar.recentSessions')}>
        <Stack spacing={1}>
          {recentSessions.length ? recentSessions.map((session) => (
            <Paper key={session.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
              <Stack spacing={0.5}>
                <Typography variant="subtitle2">
                  {formatDateTime(session.startTime, state.settings.locale)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {session.endTime ? `${t('solar.endedAt')}: ${formatDateTime(session.endTime, state.settings.locale)}` : t('dashboard.openSession')}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('solar.duration')}: {formatHours(new Date((session.endTime || new Date().toISOString())).getTime() - new Date(session.startTime).getTime())}
                </Typography>
              </Stack>
            </Paper>
          )) : <Typography variant="body2" color="text.secondary">{t('solar.noSession')}</Typography>}
        </Stack>
      </VillageCard>
    </ScreenLayout>
  );
}

function UsageFormScreen({ state, t, onNavigate, onSaveUsage, navItems }) {
  const navigateState = useLocation().state;
  const [form, setForm] = useState(() => {
    const draft = createUsageDraft(null, state);
    if (navigateState?.familyId) {
      draft.familyId = navigateState.familyId;
    }
    return draft;
  });

  const families = visibleRecords(state.families);
  const sessions = sortNewest(visibleRecords(state.solarSessions), 'startTime');

  return (
    <ScreenLayout title={t('usage.title')} subtitle={t('usage.subtitle')} navItems={navItems} activeNav="/usage/history" onNavigate={onNavigate}>
      <VillageCard>
        <Stack spacing={2}>
          <VillageSelectField
            label={t('usage.family')}
            value={form.familyId}
            options={families.map((family) => ({ value: family.id, label: family.headName }))}
            onChange={(event) => setForm((current) => ({ ...current, familyId: event.target.value }))}
          />
          <VillageSelectField
            label={t('usage.solarSession')}
            value={form.solarSessionId}
            options={sessions.map((session) => ({
              value: session.id,
              label: `${formatDateTime(session.startTime, state.settings.locale)}${session.endTime ? '' : ' · Active'}`,
            }))}
            onChange={(event) => setForm((current) => ({ ...current, solarSessionId: event.target.value }))}
          />
          <VillageTextField
            label={t('usage.hoursUsed')}
            type="number"
            value={form.hoursUsed}
            onChange={(event) => setForm((current) => ({ ...current, hoursUsed: parseNumber(event.target.value) }))}
          />
          <VillageTextField
            label={t('usage.unitsConsumed')}
            type="number"
            value={form.unitsConsumed}
            onChange={(event) => setForm((current) => ({ ...current, unitsConsumed: parseNumber(event.target.value) }))}
          />
          <VillageTextField
            label={t('common.notes')}
            multiline
            minRows={3}
            value={form.note}
            onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))}
          />
        </Stack>
      </VillageCard>
      <FormFooter
        onCancel={() => onNavigate('/usage/history')}
        onSubmit={() => onSaveUsage(form)}
        cancelLabel={t('common.cancel')}
        submitLabel={t('usage.addUsage')}
      />
    </ScreenLayout>
  );
}

function UsageHistoryScreen({ state, t, formatters, onNavigate, onDeleteUsage, navItems }) {
  const [month, setMonth] = useState(currentMonthKey());
  const records = sortNewest(
    visibleRecords(state.usageRecords).filter((record) => monthMatches(record.createdAt, month)),
    'createdAt'
  );

  return (
    <ScreenLayout
      title={t('usage.historyTitle')}
      subtitle={t('usage.subtitle')}
      navItems={navItems}
      activeNav="/usage/history"
      onNavigate={onNavigate}
      floatingAction={{ label: t('usage.addUsage'), onClick: () => onNavigate('/usage/new') }}
    >
      <VillageTextField
        label={t('common.month')}
        type="month"
        value={month}
        onChange={(event) => setMonth(event.target.value)}
      />

      {records.length ? records.map((record) => (
        <VillageCard
          key={record.id}
          title={familyNameById(state.families, record.familyId)}
          subtitle={formatDateTime(record.createdAt, state.settings.locale)}
          action={<VillageStatusPill label={record.syncStatus || 'synced'} tone={record.syncStatus === 'pending' ? 'warning' : 'success'} />}
        >
          <Stack spacing={1}>
            <Typography variant="body2">{record.unitsConsumed} units · {record.hoursUsed} h</Typography>
            <Typography variant="body2" color="text.secondary">
              {recordCurrency(Number(record.unitsConsumed || 0) * Number(state.settings.ratePerUnit || 0), formatters)}
            </Typography>
            <VillageButton tone="destructive" onClick={() => onDeleteUsage(record)}>
              {t('common.delete')}
            </VillageButton>
          </Stack>
        </VillageCard>
      )) : <VillageCard title={t('usage.historyTitle')} subtitle={t('usage.emptyHistory')} />}
    </ScreenLayout>
  );
}

function PaymentFormScreen({ state, t, onNavigate, onSavePayment, navItems }) {
  const navigateState = useLocation().state;
  const [form, setForm] = useState(() => {
    const draft = createPaymentDraft(null, state);
    if (navigateState?.familyId) {
      draft.familyId = navigateState.familyId;
    }
    return draft;
  });

  const families = visibleRecords(state.families);

  return (
    <ScreenLayout title={t('payments.title')} subtitle={t('payments.subtitle')} navItems={navItems} activeNav="/payments/history" onNavigate={onNavigate}>
      <VillageCard>
        <Stack spacing={2}>
          <VillageSelectField
            label={t('payments.family')}
            value={form.familyId}
            options={families.map((family) => ({ value: family.id, label: family.headName }))}
            onChange={(event) => setForm((current) => ({ ...current, familyId: event.target.value }))}
          />
          <VillageTextField
            label={t('common.amount')}
            type="number"
            value={form.amount}
            onChange={(event) => setForm((current) => ({ ...current, amount: parseNumber(event.target.value) }))}
          />
          <VillageSegmentedToggle
            value={form.method}
            onChange={(value) => setForm((current) => ({ ...current, method: value }))}
            options={[
              { value: 'CASH', label: t('payments.cash') },
              { value: 'UPI', label: t('payments.upi') },
            ]}
          />
          <VillageTextField
            label={t('common.notes')}
            multiline
            minRows={3}
            value={form.notes}
            onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
          />
        </Stack>
      </VillageCard>
      <FormFooter
        onCancel={() => onNavigate('/payments/history')}
        onSubmit={() => onSavePayment(form)}
        cancelLabel={t('common.cancel')}
        submitLabel={t('payments.addPayment')}
      />
    </ScreenLayout>
  );
}

function PaymentsHistoryScreen({ state, t, formatters, onNavigate, onDeletePayment, navItems }) {
  const [month, setMonth] = useState(currentMonthKey());
  const records = sortNewest(
    visibleRecords(state.payments).filter((record) => monthMatches(record.createdAt, month)),
    'createdAt'
  );

  return (
    <ScreenLayout
      title={t('payments.historyTitle')}
      subtitle={t('payments.subtitle')}
      navItems={navItems}
      activeNav="/payments/history"
      onNavigate={onNavigate}
      floatingAction={{ label: t('payments.addPayment'), onClick: () => onNavigate('/payments/new') }}
    >
      <VillageTextField
        label={t('common.month')}
        type="month"
        value={month}
        onChange={(event) => setMonth(event.target.value)}
      />

      {records.length ? records.map((record) => (
        <VillageCard
          key={record.id}
          title={familyNameById(state.families, record.familyId)}
          subtitle={`${recordCurrency(record.amount, formatters)} · ${record.method}`}
          action={<VillageStatusPill label={record.syncStatus || 'synced'} tone={record.syncStatus === 'pending' ? 'warning' : 'success'} />}
        >
          <Stack spacing={1}>
            <Typography variant="body2" color="text.secondary">{formatDateTime(record.createdAt, state.settings.locale)}</Typography>
            {record.notes ? <Typography variant="body2">{record.notes}</Typography> : null}
            <VillageButton tone="destructive" onClick={() => onDeletePayment(record)}>
              {t('common.delete')}
            </VillageButton>
          </Stack>
        </VillageCard>
      )) : <VillageCard title={t('payments.historyTitle')} subtitle={t('payments.emptyHistory')} />}
    </ScreenLayout>
  );
}

function ReportsScreen({ state, t, formatters, onNavigate, navItems }) {
  const usageRecords = visibleRecords(state.usageRecords);
  const payments = visibleRecords(state.payments);
  const dailyRows = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toDateString();
    return {
      label: formatDate(date.toISOString(), state.settings.locale),
      value: usageRecords
        .filter((record) => new Date(record.createdAt).toDateString() === key)
        .reduce((sum, record) => sum + Number(record.unitsConsumed || 0), 0),
    };
  });

  const month = currentMonthKey();
  const monthlyUsage = usageRecords.filter((record) => monthMatches(record.createdAt, month));
  const monthlyPayments = payments.filter((record) => monthMatches(record.createdAt, month));
  const outstandingRows = visibleRecords(state.families)
    .map((family) => {
      const billed = usageRecords
        .filter((record) => record.familyId === family.id)
        .reduce((sum, record) => sum + Number(record.unitsConsumed || 0) * Number(state.settings.ratePerUnit || 0), 0);
      const paid = payments
        .filter((record) => record.familyId === family.id)
        .reduce((sum, record) => sum + Number(record.amount || 0), 0);
      return {
        id: family.id,
        family: family.headName,
        billed: recordCurrency(billed, formatters),
        paid: recordCurrency(paid, formatters),
        outstanding: recordCurrency(Math.max(billed - paid, 0), formatters),
      };
    })
    .filter((row) => row.outstanding !== recordCurrency(0, formatters));

  const totalBilled = monthlyUsage.reduce((sum, record) => sum + Number(record.unitsConsumed || 0) * Number(state.settings.ratePerUnit || 0), 0);
  const totalPaid = monthlyPayments.reduce((sum, record) => sum + Number(record.amount || 0), 0);
  const cashCount = monthlyPayments.filter((item) => item.method === 'CASH').length;
  const upiCount = monthlyPayments.filter((item) => item.method === 'UPI').length;

  return (
    <ScreenLayout title={t('reports.title')} subtitle={t('reports.subtitle')} navItems={navItems} activeNav={null} onNavigate={onNavigate}>
      <VillageCard title={t('reports.dailyUsage')}>
        <VillageMiniBarChart data={dailyRows} />
      </VillageCard>

      <VillageCard title={t('reports.monthlyUsage')}>
        <VillageTrendChart
          data={dailyRows}
          title={t('reports.billedVsPaid')}
          summary={`${recordCurrency(totalBilled, formatters)} billed · ${recordCurrency(totalPaid, formatters)} paid`}
        />
      </VillageCard>

      <VillageCard title={t('reports.collectionsMix')}>
        <VillageDonutChart value={cashCount} total={Math.max(cashCount + upiCount, 1)} label={`${t('payments.cash')} / ${t('payments.upi')}`} />
      </VillageCard>

      <VillageCard title={t('reports.outstandingBalances')}>
        {outstandingRows.length ? (
          <VillageDataTable
            columns={[
              { key: 'family', label: t('families.title') },
              { key: 'billed', label: 'Billed' },
              { key: 'paid', label: 'Paid' },
              { key: 'outstanding', label: t('families.outstanding') },
            ]}
            rows={outstandingRows}
          />
        ) : (
          <Typography variant="body2" color="text.secondary">
            {t('reports.noOutstanding')}
          </Typography>
        )}
      </VillageCard>
    </ScreenLayout>
  );
}

function SettingsScreen({ state, t, onNavigate, onSetLocale, onSyncNow, onLogout, navItems }) {
  return (
    <ScreenLayout title={t('settings.title')} subtitle={t('settings.subtitle')} navItems={navItems} activeNav={null} onNavigate={onNavigate}>
      <VillageSettingRow
        icon="settings"
        title={t('common.language')}
        subtitle={`${t('common.english')} / ${t('common.hindi')}`}
        trailing={(
          <VillageSegmentedToggle
            value={state.settings.locale}
            onChange={onSetLocale}
            options={[
              { value: 'en', label: t('common.english') },
              { value: 'hi', label: t('common.hindi') },
            ]}
          />
        )}
      />
      <VillageSettingRow
        icon="reports"
        title={t('settings.syncStatus')}
        subtitle={`${getSyncLabel(state.sync, t)}${state.sync.lastSyncedAt ? ` · ${formatDateTime(state.sync.lastSyncedAt, state.settings.locale)}` : ''}`}
        trailing={<VillageButton tone="secondary" onClick={onSyncNow}>{t('common.syncNow')}</VillageButton>}
      />
      <VillageSettingRow
        icon="solar"
        title={t('settings.backup')}
        subtitle={t('settings.backupHelper')}
      />
      <VillageSettingRow
        icon="families"
        title={t('settings.access')}
        subtitle={t('settings.logoutHelper')}
        trailing={<Switch checked={state.auth.isAuthenticated} onChange={() => onLogout()} />}
      />
    </ScreenLayout>
  );
}

export default function App() {
  const [state, setState] = useState(() => createEmptyState());
  const [ready, setReady] = useState(false);
  const [loginMessage, setLoginMessage] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const syncInFlight = useRef(false);

  const t = useMemo(() => createTranslator(state.settings.locale || DEFAULT_LOCALE), [state.settings.locale]);
  const formatters = useMemo(() => createFormatters(state.settings.locale || DEFAULT_LOCALE), [state.settings.locale]);

  const navItems = useMemo(
    () =>
      PRIMARY_NAV_ITEMS.map((item) => ({
        value: item.value,
        label: t(item.labelKey),
        icon: item.icon,
      })),
    [t]
  );

  const activeNav = useMemo(() => {
    const current = PRIMARY_NAV_ITEMS.find((item) => item.match === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(item.match));
    return current?.value || null;
  }, [location.pathname]);

  useEffect(() => {
    loadState()
      .then((snapshot) => {
        setState(snapshot);
        setReady(true);
      })
      .catch(() => {
        setState(createEmptyState());
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!ready) return;
    void saveState(state);
  }, [ready, state]);

  const syncNow = async () => {
    if (!ready || syncInFlight.current) return;
    if (!navigator.onLine) {
      setState((previous) => ({
        ...previous,
        sync: {
          ...previous.sync,
          status: 'offline',
        },
      }));
      return;
    }

    syncInFlight.current = true;
    setState((previous) => ({
      ...previous,
      sync: {
        ...previous.sync,
        status: 'syncing',
        lastError: null,
      },
    }));

    try {
      const result = await syncWithServer({
        villageId: state.meta.villageId,
        deviceId: state.meta.deviceId,
        cursor: state.sync.cursor,
        pendingMutations: state.sync.pendingMutations,
      });

      setState((previous) => {
        let next = markMutationAccepted(previous, result.acceptedIds);
        next = applyRemoteChanges(next, result.changes);
        return {
          ...next,
          sync: {
            ...next.sync,
            cursor: result.cursor,
            status: 'idle',
            lastSyncedAt: new Date().toISOString(),
            lastError: null,
          },
        };
      });
    } catch (error) {
      setState((previous) => ({
        ...previous,
        sync: {
          ...previous.sync,
          status: navigator.onLine ? 'error' : 'offline',
          lastError: error.message || 'Sync failed',
        },
      }));
    } finally {
      syncInFlight.current = false;
    }
  };

  useEffect(() => {
    if (!ready) return undefined;

    const onOnline = () => {
      setState((previous) => ({
        ...previous,
        sync: {
          ...previous.sync,
          status: previous.sync.pendingMutations.length ? 'syncing' : 'idle',
        },
      }));
      void syncNow();
    };

    const onOffline = () => {
      setState((previous) => ({
        ...previous,
        sync: {
          ...previous.sync,
          status: 'offline',
        },
      }));
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    if (navigator.onLine && (state.sync.pendingMutations.length || !state.sync.lastSyncedAt)) {
      void syncNow();
    }
  }, [ready, state.sync.pendingMutations.length]);

  const handleLogin = async (phoneNumber, password) => {
    setIsLoggingIn(true);
    setLoginMessage('');

    let operator = {
      id: `operator-${phoneNumber}`,
      name: 'Village Operator',
      phoneNumber,
    };
    let token = `mock-${phoneNumber}`;

    if (navigator.onLine) {
      try {
        const result = await loginWithWorker({ phoneNumber, password });
        operator = result.operator || operator;
        token = result.token || token;
      } catch {
        setLoginMessage(t('auth.error'));
      }
    }

    setState((previous) => ({
      ...previous,
      auth: {
        isAuthenticated: true,
        operator,
        token,
        lastLoginAt: new Date().toISOString(),
      },
    }));
    setIsLoggingIn(false);
    navigate('/', { replace: true });
  };

  const handleLogout = () => {
    setState((previous) => ({
      ...previous,
      auth: {
        ...previous.auth,
        isAuthenticated: false,
        token: null,
      },
    }));
    navigate('/login', { replace: true });
  };

  const setLocale = (locale) => {
    setState((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        locale,
      },
    }));
  };

  const handleSaveFamily = (existing, form) => {
    const timestamp = new Date().toISOString();
    const record = {
      ...form,
      updatedAt: timestamp,
      createdAt: existing?.createdAt || timestamp,
      revision: nextRecordRevision(existing || form),
    };

    setState((previous) => queueCollectionMutation(previous, 'families', 'family', record));
    navigate(existing ? `/families/${existing.id}` : '/families', { replace: true });
  };

  const handleToggleFamily = (family) => {
    const record = {
      ...family,
      active: !family.active,
      updatedAt: new Date().toISOString(),
      revision: nextRecordRevision(family),
    };
    setState((previous) => queueCollectionMutation(previous, 'families', 'family', record));
  };

  const handleStartSolar = () => {
    const timestamp = new Date().toISOString();
    const session = {
      id: uid('solar-session'),
      startTime: timestamp,
      endTime: null,
      operatorId: state.auth.operator.id,
      note: '',
      createdAt: timestamp,
      updatedAt: timestamp,
      revision: 1,
    };
    setState((previous) => queueCollectionMutation(previous, 'solarSessions', 'solarSession', session));
  };

  const handleStopSolar = (session) => {
    const timestamp = new Date().toISOString();
    const updated = {
      ...session,
      endTime: timestamp,
      updatedAt: timestamp,
      revision: nextRecordRevision(session),
    };
    setState((previous) => queueCollectionMutation(previous, 'solarSessions', 'solarSession', updated));
  };

  const handleSaveUsage = (form) => {
    const timestamp = new Date().toISOString();
    const record = {
      ...form,
      updatedAt: timestamp,
      createdAt: form.createdAt || timestamp,
      revision: nextRecordRevision(form),
    };
    setState((previous) => queueCollectionMutation(previous, 'usageRecords', 'usage', record));
    navigate('/usage/history', { replace: true });
  };

  const handleDeleteUsage = (record) => {
    setState((previous) => queueDeleteMutation(previous, 'usageRecords', 'usage', record));
  };

  const handleSavePayment = (form) => {
    const timestamp = new Date().toISOString();
    const record = {
      ...form,
      updatedAt: timestamp,
      createdAt: form.createdAt || timestamp,
      revision: nextRecordRevision(form),
    };
    setState((previous) => queueCollectionMutation(previous, 'payments', 'payment', record));
    navigate('/payments/history', { replace: true });
  };

  const handleDeletePayment = (record) => {
    setState((previous) => queueDeleteMutation(previous, 'payments', 'payment', record));
  };

  const handleRateChange = (value) => {
    setState((previous) => queueSettingMutation(previous, 'ratePerUnit', value));
  };

  const handleNavigate = (nextPath) => navigate(nextPath);

  if (!ready) {
    return <ScreenLayout title={t('app.name')} subtitle={t('app.loading')} showNav={false} />;
  }

  const sharedProps = {
    state,
    t,
    formatters,
    onNavigate: handleNavigate,
    navItems,
  };

  return (
    <Routes>
      <Route
        path="/login"
        element={state.auth.isAuthenticated ? (
          <Navigate to="/" replace />
        ) : (
          <LoginScreen
            t={t}
            locale={state.settings.locale}
            setLocale={setLocale}
            onLogin={handleLogin}
            errorMessage={loginMessage}
            isSubmitting={isLoggingIn}
          />
        )}
      />
      <Route path="/design-system" element={<DesignSystemShowcase />} />
      <Route
        path="/"
        element={state.auth.isAuthenticated ? (
          <DashboardScreen {...sharedProps} onStartSolar={handleStartSolar} onStopSolar={handleStopSolar} />
        ) : (
          <Navigate to="/login" replace />
        )}
      />
      <Route path="/families" element={state.auth.isAuthenticated ? <FamiliesScreen {...sharedProps} onToggleFamily={handleToggleFamily} /> : <Navigate to="/login" replace />} />
      <Route path="/families/new" element={state.auth.isAuthenticated ? <FamilyFormScreen {...sharedProps} onSave={handleSaveFamily} /> : <Navigate to="/login" replace />} />
      <Route path="/families/:id/edit" element={state.auth.isAuthenticated ? <FamilyFormScreen {...sharedProps} onSave={handleSaveFamily} /> : <Navigate to="/login" replace />} />
      <Route path="/families/:id" element={state.auth.isAuthenticated ? <FamilyDetailScreen {...sharedProps} /> : <Navigate to="/login" replace />} />
      <Route path="/solar" element={state.auth.isAuthenticated ? <SolarScreen {...sharedProps} onStartSolar={handleStartSolar} onStopSolar={handleStopSolar} /> : <Navigate to="/login" replace />} />
      <Route path="/usage/new" element={state.auth.isAuthenticated ? <UsageFormScreen {...sharedProps} onSaveUsage={handleSaveUsage} /> : <Navigate to="/login" replace />} />
      <Route path="/usage/history" element={state.auth.isAuthenticated ? <UsageHistoryScreen {...sharedProps} onDeleteUsage={handleDeleteUsage} /> : <Navigate to="/login" replace />} />
      <Route path="/payments/new" element={state.auth.isAuthenticated ? <PaymentFormScreen {...sharedProps} onSavePayment={handleSavePayment} /> : <Navigate to="/login" replace />} />
      <Route path="/payments/history" element={state.auth.isAuthenticated ? <PaymentsHistoryScreen {...sharedProps} onDeletePayment={handleDeletePayment} /> : <Navigate to="/login" replace />} />
      <Route path="/reports" element={state.auth.isAuthenticated ? <ReportsScreen {...sharedProps} /> : <Navigate to="/login" replace />} />
      <Route path="/settings" element={state.auth.isAuthenticated ? <SettingsScreen {...sharedProps} onSetLocale={setLocale} onSyncNow={syncNow} onLogout={handleLogout} /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to={state.auth.isAuthenticated ? '/' : '/login'} replace />} />
    </Routes>
  );
}
