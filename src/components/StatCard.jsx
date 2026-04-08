import { Card, CardContent, Stack, Typography } from '@mui/material';

export default function StatCard({ label, value, helper, tone = 'default' }) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={0.75}>
          <Typography
            variant="overline"
            sx={{ color: tone === 'accent' ? 'primary.main' : 'text.secondary', letterSpacing: 1.1 }}
          >
            {label}
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 600 }}>
            {value}
          </Typography>
          {helper ? (
            <Typography variant="body2" color="text.secondary">
              {helper}
            </Typography>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
}
