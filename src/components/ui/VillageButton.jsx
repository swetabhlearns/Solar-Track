import { Button } from '@mui/material';

const variantMap = {
  primary: {
    variant: 'contained',
    color: 'primary',
  },
  secondary: {
    variant: 'outlined',
    color: 'secondary',
  },
  destructive: {
    variant: 'outlined',
    color: 'error',
  },
  inverse: {
    variant: 'contained',
    color: 'secondary',
  },
};

export default function VillageButton({ tone = 'primary', sx, ...props }) {
  const config = variantMap[tone] || variantMap.primary;

  return (
    <Button
      {...config}
      {...props}
      sx={{
        width: props.fullWidth ? '100%' : undefined,
        justifyContent: 'center',
        fontWeight: 600,
        ...sx,
      }}
    />
  );
}
