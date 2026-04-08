import { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

function makeFamilyDraft(family) {
  return {
    id: family?.id || null,
    name: family?.name || '',
    headName: family?.headName || '',
    phone: family?.phone || '',
    membersCount: family?.membersCount ? String(family.membersCount) : '',
    address: family?.address || '',
    active: family?.active !== undefined ? family.active : true,
  };
}

export default function FamilyDialog({ open, value, onClose, onSave, fullScreen = false, t = (key) => key }) {
  const [form, setForm] = useState(makeFamilyDraft(value));

  useEffect(() => {
    setForm(makeFamilyDraft(value));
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
      <DialogTitle>{isEdit ? t('dialogs.family.editTitle') : t('dialogs.family.addTitle')}</DialogTitle>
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
            label={t('dialogs.family.familyName')}
            value={form.name}
            onChange={(event) => setForm((draft) => ({ ...draft, name: event.target.value }))}
            fullWidth
            autoFocus
          />
          <TextField
            label={t('dialogs.family.headName')}
            value={form.headName}
            onChange={(event) => setForm((draft) => ({ ...draft, headName: event.target.value }))}
            fullWidth
          />
          <TextField
            label={t('dialogs.family.phone')}
            value={form.phone}
            onChange={(event) => setForm((draft) => ({ ...draft, phone: event.target.value }))}
            fullWidth
          />
          <TextField
            label={t('dialogs.family.members')}
            type="number"
            value={form.membersCount}
            onChange={(event) => setForm((draft) => ({ ...draft, membersCount: event.target.value }))}
            fullWidth
            inputProps={{ min: 0 }}
          />
          <TextField
            label={t('dialogs.family.address')}
            value={form.address}
            onChange={(event) => setForm((draft) => ({ ...draft, address: event.target.value }))}
            fullWidth
            multiline
            minRows={3}
          />
          <FormControl fullWidth>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.75 }}>
              {t('dialogs.family.status')}
            </Typography>
            <Select
              value={form.active ? 'active' : 'archived'}
              onChange={(event) =>
                setForm((draft) => ({
                  ...draft,
                  active: event.target.value === 'active',
                }))
              }
              >
              <MenuItem value="active">{t('common.active')}</MenuItem>
              <MenuItem value="archived">{t('common.archived')}</MenuItem>
            </Select>
          </FormControl>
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
        <Button variant="contained" onClick={() => onSave(form)} disabled={!form.name.trim()}>
          {isEdit ? t('common.saveChanges') : t('common.addFamily')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
