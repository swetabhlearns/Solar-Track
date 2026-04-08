import { Box, Stack, Typography } from '@mui/material';

function buildPolyline(data, width, height, padding) {
  const max = Math.max(...data.map((item) => item.value), 1);
  const min = Math.min(...data.map((item) => item.value), 0);
  const range = Math.max(max - min, 1);

  return data
    .map((item, index) => {
      const x = padding + (index * (width - padding * 2)) / Math.max(data.length - 1, 1);
      const y = height - padding - ((item.value - min) / range) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(' ');
}

export default function VillageTrendChart({ data = [], stroke = '#1E293B', title, summary }) {
  const width = 320;
  const height = 140;
  const padding = 14;
  const points = buildPolyline(data, width, height, padding);

  return (
    <Stack spacing={1.25}>
      {title ? (
        <Stack spacing={0.25}>
          <Typography variant="subtitle1">{title}</Typography>
          {summary ? (
            <Typography variant="body2" color="text.secondary">
              {summary}
            </Typography>
          ) : null}
        </Stack>
      ) : null}
      <Box sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', p: 1, backgroundColor: 'background.paper' }}>
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="140" role="img" aria-label={title || 'Trend chart'}>
          <path d={`M ${points}`} fill="none" stroke={stroke} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {points.split(' ').map((point) => {
            const [cx, cy] = point.split(',');
            return <circle key={point} cx={cx} cy={cy} r="4" fill={stroke} />;
          })}
        </svg>
      </Box>
      <Stack direction="row" justifyContent="space-between">
        {data.map((item) => (
          <Typography key={item.label} variant="caption" color="text.secondary">
            {item.label}
          </Typography>
        ))}
      </Stack>
    </Stack>
  );
}
