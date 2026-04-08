import { Box, Stack, Typography } from '@mui/material';

export default function VillageMiniBarChart({ data = [] }) {
  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <Stack spacing={1.25}>
      {data.map((item) => (
        <Stack key={item.label} spacing={0.5}>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2">{item.label}</Typography>
            <Typography variant="body2" color="text.secondary">
              {item.value}
            </Typography>
          </Stack>
          <Box sx={{ height: 10, borderRadius: 999, backgroundColor: '#E2E8F0', overflow: 'hidden' }}>
            <Box
              sx={{
                height: '100%',
                width: `${(item.value / max) * 100}%`,
                borderRadius: 999,
                backgroundColor: item.color || 'primary.main',
              }}
            />
          </Box>
        </Stack>
      ))}
    </Stack>
  );
}
