import { Paper, Stack, ToggleButton, ToggleButtonGroup } from '@mui/material';

export default function VillageSegmentedToggle({ value, onChange, options = [], exclusive = true }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 0.5,
        borderRadius: 999,
        backgroundColor: 'background.paper',
      }}
    >
      <ToggleButtonGroup
        value={value}
        exclusive={exclusive}
        onChange={(_, nextValue) => {
          if (nextValue !== null) {
            onChange?.(nextValue);
          }
        }}
        fullWidth
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(options.length, 1)}, minmax(0, 1fr))`,
          gap: 0.5,
          border: 'none',
        }}
      >
        {options.map((option) => (
          <ToggleButton
            key={option.value}
            value={option.value}
            sx={{
              border: 'none !important',
              borderRadius: 999,
              minHeight: 46,
              fontWeight: 600,
              '&.Mui-selected': {
                backgroundColor: option.tone === 'success' ? 'success.main' : 'primary.main',
                color: option.tone === 'success' ? 'success.contrastText' : 'primary.contrastText',
              },
            }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center">
              {option.icon || null}
              <span>{option.label}</span>
            </Stack>
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Paper>
  );
}
