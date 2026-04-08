import { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { localDateInput } from '../lib/helpers.js';

function makeUsageDraft(record, familyId) {
  return {
    id: record?.id || null,
    familyId: record?.familyId || familyId || '',
    date: record?.date || localDateInput(),
    units: record?.units ? String(record.units) : '',
    note: record?.note || '',
  };
}

export default function UsageDialog({ open, value, families, onClose, onSave, fullScreen = false, t = (key) => key }) {
  const [form, setForm] = useState(makeUsageDraft(value, families[0]?.id || ''));

  useEffect(() => {
    setForm(makeUsageDraft(value, families[0]?.id || ''));
  }, [value, families]);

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
      <DialogTitle>{isEdit ? t('dialogs.usage.editTitle') : t('dialogs.usage.addTitle')}</DialogTitle>
      <DialogContent
        dividers
        sx={{
          px: { xs: 2, sm: 3 },
          pb: fullScreen ? 13 : undefined,
          flex: fullScreen ? 1 : undefined,
        }}
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            select
            label={t('dialogs.usage.family')}
            value={form.familyId}
            onChange={(event) => setForm((draft) => ({ ...draft, familyId: event.target.value }))}
            fullWidth
          >
            {families.map((family) => (
              <MenuItem key={family.id} value={family.id}>
                {family.active ? family.name : `${family.name} (${t('common.archived')})`}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label={t('dialogs.usage.date')}
            type="date"
            value={form.date}
            onChange={(event) => setForm((draft) => ({ ...draft, date: event.target.value }))}
            fullWidth
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            label={t('dialogs.usage.units')}
            type="number"
            value={form.units}
            onChange={(event) => setForm((draft) => ({ ...draft, units: event.target.value }))}
            fullWidth
            inputProps={{ min: 0, step: '0.1' }}
          />
          <TextField
            label={t('dialogs.usage.note')}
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
        <Button variant="contained" onClick={() => onSave(form)} disabled={!form.familyId || !form.units}>
          {isEdit ? t('common.saveChanges') : t('common.addUsage')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
