import { Paper, Stack, Typography, ButtonBase } from '@mui/material';
import AppIcon from './AppIcon.jsx';

export default function VillageBottomNav({ items = [], active, onChange }) {
  return (
    <Paper
      elevation={10}
      sx={{
        p: 0.75,
        pb: 'calc(0.75rem + env(safe-area-inset-bottom))',
        borderRadius: 5,
        border: '1px solid',
        borderColor: 'divider',
        backgroundColor: 'rgba(255,255,255,0.98)',
        backdropFilter: 'blur(12px)',
        boxShadow: '0 18px 44px rgba(15, 23, 42, 0.16)',
        width: '100%',
      }}
    >
      <Stack direction="row" spacing={0.5}>
        {items.map((item) => {
          const selected = active === item.value;
          return (
            <ButtonBase
              key={item.value}
              onClick={() => onChange?.(item.value)}
              sx={{
                flex: 1,
                minHeight: 60,
                borderRadius: 3,
                px: 0.75,
                backgroundColor: selected ? 'primary.main' : 'transparent',
                color: selected ? 'primary.contrastText' : 'secondary.main',
              }}
            >
              <Stack spacing={0.5} alignItems="center">
                <AppIcon name={item.icon} sx={{ fontSize: 22 }} />
                <Typography variant="caption" sx={{ color: 'inherit', fontWeight: 600 }}>
                  {item.label}
                </Typography>
              </Stack>
            </ButtonBase>
          );
        })}
      </Stack>
    </Paper>
  );
}
