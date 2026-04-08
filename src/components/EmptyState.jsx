import { Button, Paper, Stack, Typography } from '@mui/material';

export default function EmptyState({ title, body, action }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 3,
        borderStyle: 'dashed',
        backgroundColor: 'rgba(255,255,255,0.75)',
      }}
    >
      <Stack spacing={1.5} alignItems="flex-start">
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {body}
        </Typography>
        {action === undefined ? <Button variant="contained">Action</Button> : action}
      </Stack>
    </Paper>
  );
}
