import { InputAdornment, TextField } from '@mui/material';
import AppIcon from './AppIcon.jsx';

export default function VillageSearchField(props) {
  return (
    <TextField
      {...props}
      fullWidth
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <AppIcon name="search" sx={{ fontSize: 20, color: 'text.secondary' }} />
          </InputAdornment>
        ),
        ...(props.InputProps || {}),
      }}
    />
  );
}
