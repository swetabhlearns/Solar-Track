import { Box, Stack, Typography } from '@mui/material';

export default function VillageDonutChart({ value = 0, total = 100, label, color = '#10B981' }) {
  const safeTotal = Math.max(total, 1);
  const progress = Math.min(Math.max(value / safeTotal, 0), 1);
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashoffset = circumference * (1 - progress);

  return (
    <Stack direction="row" spacing={2} alignItems="center">
      <Box sx={{ position: 'relative', width: 96, height: 96 }}>
        <svg viewBox="0 0 96 96" width="96" height="96" role="img" aria-label={label || 'Donut chart'}>
          <circle cx="48" cy="48" r={radius} stroke="#E2E8F0" strokeWidth="12" fill="none" />
          <circle
            cx="48"
            cy="48"
            r={radius}
            stroke={color}
            strokeWidth="12"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashoffset}
            transform="rotate(-90 48 48)"
          />
        </svg>
        <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {Math.round(progress * 100)}%
          </Typography>
        </Box>
      </Box>
      <Stack spacing={0.5}>
        {label ? <Typography variant="subtitle1">{label}</Typography> : null}
        <Typography variant="body2" color="text.secondary">
          {value} / {safeTotal}
        </Typography>
      </Stack>
    </Stack>
  );
}
