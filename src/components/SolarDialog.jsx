import { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  FormControl,
} from '@mui/material';
import { localDateTimeInput } from '../lib/helpers.js';

function makeSolarDraft(event) {
  return {
    id: event?.id || null,
    type: event?.type || 'ON',
    timestamp: event?.timestamp || localDateTimeInput(),
    note: event?.note || '',
  };
}

export default function SolarDialog({ open, value, onClose, onSave, fullScreen = false, t = (key) => key }) {
  const [form, setForm] = useState(makeSolarDraft(value));

  useEffect(() => {
    setForm(makeSolarDraft(value));
  }, [value]);

  const isEdit = Boolean(value?.id);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      PaperProps={
        fullScreen
          ? {
              sx: {
                display: 'flex',
                flexDirection: 'column',
              },
            }
          : undefined
      }
    >
      <DialogTitle>{isEdit ? t('dialogs.solar.editTitle') : t('dialogs.solar.addTitle')}</DialogTitle>
      <DialogContent
        dividers
        sx={{
          px: { xs: 2, sm: 3 },
          pb: fullScreen ? 13 : undefined,
          flex: fullScreen ? 1 : undefined,
        }}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <FormControl fullWidth>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.75 }}>
              {t('dialogs.solar.eventType')}
            </Typography>
            <Select
              value={form.type}
              onChange={(event) => setForm((draft) => ({ ...draft, type: event.target.value }))}
            >
              <MenuItem value="ON">{t('solar.on')}</MenuItem>
              <MenuItem value="OFF">{t('solar.off')}</MenuItem>
            </Select>
          </FormControl>
          <TextField
            label={t('dialogs.solar.timestamp')}
            type="datetime-local"
            value={form.timestamp}
            onChange={(event) => setForm((draft) => ({ ...draft, timestamp: event.target.value }))}
            fullWidth
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label={t('dialogs.solar.note')}
            value={form.note}
            onChange={(event) => setForm((draft) => ({ ...draft, note: event.target.value }))}
            fullWidth
            multiline
            minRows={2}
          />
        </Stack>
      </DialogContent>
      <DialogActions
        sx={{
          px: { xs: 2, sm: 3 },
          pb: { xs: 2, sm: 1.5 },
          pt: 1.5,
          position: fullScreen ? 'sticky' : 'static',
          bottom: 0,
          backgroundColor: 'background.paper',
          borderTop: fullScreen ? '1px solid' : 'none',
          borderColor: 'divider',
          justifyContent: 'space-between',
        }}
      >
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="contained" onClick={() => onSave(form)} disabled={!form.timestamp}>
          {isEdit ? t('common.saveChanges') : t('common.addEvent')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
