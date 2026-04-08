import { Card, CardContent, Stack, Typography, Box } from '@mui/material';

export default function SectionCard({ title, action, children, subtitle }) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
          >
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {title}
              </Typography>
              {subtitle ? (
                <Typography variant="body2" color="text.secondary">
                  {subtitle}
                </Typography>
              ) : null}
            </Box>
            {action || null}
          </Stack>
          {children}
        </Stack>
      </CardContent>
    </Card>
  );
}
