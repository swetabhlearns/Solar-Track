import { Chip } from '@mui/material';

const colorMap = {
  success: 'success',
  error: 'error',
  warning: 'primary',
  neutral: 'default',
};

export default function VillageStatusPill({ label, tone = 'neutral', variant = 'filled', sx }) {
  return <Chip size="small" label={label} color={colorMap[tone] || 'default'} variant={variant} sx={sx} />;
}
