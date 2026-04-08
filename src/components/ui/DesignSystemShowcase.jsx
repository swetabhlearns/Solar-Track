import { Box, Chip, Container, Divider, Stack, Typography } from '@mui/material';
import VillageButton from './VillageButton.jsx';
import VillageCard from './VillageCard.jsx';
import VillageMetricCard from './VillageMetricCard.jsx';
import VillageStatusPill from './VillageStatusPill.jsx';
import VillageSearchField from './VillageSearchField.jsx';
import { VillageSelectField, VillageTextField } from './VillageFormField.jsx';
import VillageSegmentedToggle from './VillageSegmentedToggle.jsx';
import VillageMiniBarChart from './VillageMiniBarChart.jsx';
import VillageTrendChart from './VillageTrendChart.jsx';
import VillageDonutChart from './VillageDonutChart.jsx';
import VillageDataTable from './VillageDataTable.jsx';
import VillageBottomNav from './VillageBottomNav.jsx';
import VillageSettingRow from './VillageSettingRow.jsx';
import AppIcon from './AppIcon.jsx';

const usageData = [
  { label: 'Mon', value: 9, color: '#F59E0B' },
  { label: 'Tue', value: 7, color: '#1E293B' },
  { label: 'Wed', value: 5, color: '#10B981' },
];

const trendData = [
  { label: 'Mon', value: 14 },
  { label: 'Tue', value: 18 },
  { label: 'Wed', value: 16 },
  { label: 'Thu', value: 21 },
  { label: 'Fri', value: 19 },
];

const tableColumns = [
  { key: 'family', label: 'Family' },
  { key: 'units', label: 'Units', align: 'right' },
  { key: 'paid', label: 'Paid', align: 'right' },
];

const tableRows = [
  { id: 1, family: 'House 12', units: '18', paid: 'Rs 240' },
  { id: 2, family: 'House 18', units: '11', paid: 'Rs 160' },
];

export default function DesignSystemShowcase() {
  return (
    <Box sx={{ minHeight: '100vh', background: 'linear-gradient(180deg, #f8fafc 0%, #eef4fb 100%)', py: 3 }}>
      <Container maxWidth="sm" sx={{ px: 1.5 }}>
        <Stack spacing={2}>
          <VillageCard
            title="SuryaGrid Design System"
            subtitle="Mobile-first component kit for village solar management."
            action={<Chip label="Design Preview" color="primary" />}
          >
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <VillageStatusPill label="English" tone="success" />
              <VillageStatusPill label="Hindi ready" tone="warning" variant="outlined" />
              <VillageStatusPill label="Offline-first" tone="neutral" variant="outlined" />
            </Stack>
          </VillageCard>

          <VillageCard title="Icons" subtitle="Primary navigation and status glyphs.">
            <Stack direction="row" spacing={1.25} justifyContent="space-between">
              {['families', 'solar', 'payments', 'usage', 'reports', 'settings'].map((name) => (
                <Stack key={name} spacing={0.5} alignItems="center">
                  <Stack sx={{ width: 44, height: 44, borderRadius: 2.5, display: 'grid', placeItems: 'center', backgroundColor: 'rgba(245, 158, 11, 0.16)' }}>
                    <AppIcon name={name} sx={{ fontSize: 22, color: 'secondary.main' }} />
                  </Stack>
                  <Typography variant="caption">{name}</Typography>
                </Stack>
              ))}
            </Stack>
          </VillageCard>

          <VillageMetricCard
            icon={<AppIcon name="solar" sx={{ fontSize: 22, color: 'primary.main' }} />}
            label="Solar active"
            value="04h 20m"
            helper="Current session running since 8:15 AM"
            status="Live"
          />

          <VillageCard title="Buttons">
            <Stack spacing={1}>
              <VillageButton fullWidth tone="primary">Add family</VillageButton>
              <VillageButton fullWidth tone="secondary">View report</VillageButton>
              <VillageButton fullWidth tone="inverse">Save payment</VillageButton>
              <VillageButton fullWidth tone="destructive">Delete record</VillageButton>
            </Stack>
          </VillageCard>

          <VillageCard title="Inputs and Toggles">
            <Stack spacing={1.5}>
              <VillageSearchField label="Search families" placeholder="Head name or house number" />
              <VillageTextField label="Head name" placeholder="Enter name" />
              <VillageSelectField
                label="Connection type"
                value="BASIC"
                options={[
                  { value: 'BASIC', label: 'Basic' },
                  { value: 'PREMIUM', label: 'Premium' },
                ]}
              />
              <VillageSegmentedToggle
                value="CASH"
                options={[
                  { value: 'CASH', label: 'Cash' },
                  { value: 'UPI', label: 'UPI', tone: 'success' },
                ]}
              />
            </Stack>
          </VillageCard>

          <VillageCard title="Charts" subtitle="Simple charts for low-literacy reporting.">
            <Stack spacing={2}>
              <VillageMiniBarChart data={usageData} />
              <Divider />
              <VillageTrendChart title="Weekly trend" summary="Usage rose steadily this week." data={trendData} />
              <Divider />
              <VillageDonutChart label="Payments collected" value={74} total={100} />
            </Stack>
          </VillageCard>

          <VillageCard title="Table" subtitle="Use structured tables only for summaries and reports.">
            <VillageDataTable columns={tableColumns} rows={tableRows} />
          </VillageCard>

          <VillageCard title="Settings Row">
            <VillageSettingRow
              icon="settings"
              title="Language"
              subtitle="English / Hindi"
              trailing={<VillageStatusPill label="Ready" tone="success" />}
            />
          </VillageCard>

          <VillageCard title="Bottom Navigation">
            <VillageBottomNav
              active="home"
              items={[
                { value: 'home', label: 'Home', icon: 'home' },
                { value: 'families', label: 'Families', icon: 'families' },
                { value: 'usage', label: 'Usage', icon: 'usage' },
                { value: 'payments', label: 'Payments', icon: 'payments' },
              ]}
            />
          </VillageCard>
        </Stack>
      </Container>
    </Box>
  );
}
