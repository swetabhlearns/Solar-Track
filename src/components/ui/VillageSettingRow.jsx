import { Paper, Stack, Typography } from '@mui/material';
import AppIcon from './AppIcon.jsx';

export default function VillageSettingRow({ icon, title, subtitle, trailing }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
      <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Stack
            alignItems="center"
            justifyContent="center"
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2.5,
              backgroundColor: 'rgba(245, 158, 11, 0.15)',
              color: 'secondary.main',
            }}
          >
            <AppIcon name={icon} sx={{ fontSize: 22 }} />
          </Stack>
          <Stack spacing={0.25}>
            <Typography variant="subtitle1">{title}</Typography>
            {subtitle ? (
              <Typography variant="body2" color="text.secondary">
                {subtitle}
              </Typography>
            ) : null}
          </Stack>
        </Stack>
        {trailing || null}
      </Stack>
    </Paper>
  );
}
