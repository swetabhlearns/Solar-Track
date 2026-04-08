import { MenuItem, TextField } from '@mui/material';

export function VillageTextField(props) {
  return <TextField {...props} fullWidth />;
}

export function VillageSelectField({ options = [], ...props }) {
  return (
    <TextField {...props} fullWidth select>
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
