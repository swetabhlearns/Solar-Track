import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    primary: {
      main: '#F59E0B',
      dark: '#D97706',
      contrastText: '#1E293B',
    },
    secondary: {
      main: '#1E293B',
      dark: '#0F172A',
      contrastText: '#F8FAFC',
    },
    success: {
      main: '#10B981',
      dark: '#059669',
      contrastText: '#F8FAFC',
    },
    error: {
      main: '#EF4444',
      dark: '#DC2626',
      contrastText: '#F8FAFC',
    },
    background: {
      default: '#F8FAFC',
      paper: '#ffffff',
    },
    text: {
      primary: '#0F172A',
      secondary: '#64748B',
    },
    divider: '#E2E8F0',
  },
  shape: {
    borderRadius: 20,
  },
  typography: {
    fontFamily: '"Figtree", "Segoe UI", system-ui, sans-serif',
    fontWeightLight: 300,
    fontWeightRegular: 400,
    fontWeightMedium: 600,
    fontWeightBold: 700,
    h1: { fontWeight: 700, fontSize: '2rem', lineHeight: 1.125, letterSpacing: -0.4 },
    h2: { fontWeight: 700, fontSize: '1.75rem', lineHeight: 1.15, letterSpacing: -0.3 },
    h3: { fontWeight: 700, fontSize: '1.5rem', lineHeight: 1.2, letterSpacing: -0.2 },
    h4: { fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.25 },
    h5: { fontWeight: 700, fontSize: '1.125rem', lineHeight: 1.3 },
    h6: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.35 },
    body1: { fontSize: '1rem', lineHeight: 1.5 },
    body2: { fontSize: '0.875rem', lineHeight: 1.45 },
    subtitle1: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.4 },
    subtitle2: { fontWeight: 600, fontSize: '0.875rem', lineHeight: 1.4 },
    caption: { fontSize: '0.75rem', lineHeight: 1.35, fontWeight: 500 },
    button: { textTransform: 'none', fontWeight: 600, fontSize: '1rem', lineHeight: 1.25 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          color: '#0F172A',
          backgroundColor: '#F8FAFC',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.05)',
          borderBottom: '1px solid rgba(226, 232, 240, 0.95)',
          backdropFilter: 'blur(14px)',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: '0 10px 24px rgba(15, 23, 42, 0.06)',
          border: '1px solid rgba(226, 232, 240, 0.92)',
          borderRadius: 20,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderColor: '#E2E8F0',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          minHeight: 52,
          borderRadius: 16,
          boxShadow: 'none',
          paddingInline: 18,
        },
        containedPrimary: {
          boxShadow: '0 12px 24px rgba(245, 158, 11, 0.22)',
        },
      },
    },
    MuiFab: {
      styleOverrides: {
        root: {
          borderRadius: 999,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          minHeight: 52,
          backgroundColor: '#FFFFFF',
        },
        notchedOutline: {
          borderColor: '#CBD5E1',
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: '#64748B',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontWeight: 600,
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          paddingTop: 14,
          paddingBottom: 14,
        },
        head: {
          fontWeight: 600,
          color: '#1E293B',
          backgroundColor: '#F8FAFC',
        },
      },
    },
  },
});
