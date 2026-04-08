import { Chip, Stack, Typography } from '@mui/material';
import VillageCard from './VillageCard.jsx';

export default function VillageMetricCard({ icon, label, value, helper, status }) {
  return (
    <VillageCard>
      <Stack spacing={1}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Stack direction="row" spacing={1} alignItems="center">
            {icon}
            <Typography variant="subtitle2" color="text.secondary">
              {label}
            </Typography>
          </Stack>
          {status ? <Chip size="small" label={status} color="success" /> : null}
        </Stack>
        <Typography variant="h3" sx={{ lineHeight: 1 }}>
          {value}
        </Typography>
        {helper ? (
          <Typography variant="body2" color="text.secondary">
            {helper}
          </Typography>
        ) : null}
      </Stack>
    </VillageCard>
  );
}
