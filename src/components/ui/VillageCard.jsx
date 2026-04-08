import { Card, CardContent, Stack, Typography } from '@mui/material';

export default function VillageCard({ title, subtitle, action, children, sx }) {
  return (
    <Card sx={sx}>
      <CardContent sx={{ p: 2.25 }}>
        <Stack spacing={1.5}>
          {(title || subtitle || action) ? (
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Stack spacing={0.5}>
                {title ? (
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {title}
                  </Typography>
                ) : null}
                {subtitle ? (
                  <Typography variant="body2" color="text.secondary">
                    {subtitle}
                  </Typography>
                ) : null}
              </Stack>
              {action || null}
            </Stack>
          ) : null}
          {children}
        </Stack>
      </CardContent>
    </Card>
  );
}
