/**
 * Colour palette for the whole app.
 *
 * The design uses a deep-navy dark theme with an indigo/violet accent,
 * matching the reference mock-up.
 */
export const colors = {
  /* ---- Backgrounds ---------------------------------------------------- */
  /** Screen background (deepest navy). */
  background: '#0B1020',
  /** Slightly lighter panel used behind toolbars. */
  surface: '#111A2E',
  /** Canvas card / toolbar pill background. */
  card: '#151C33',
  /** Subtle border used around cards and pills. */
  border: 'rgba(148, 163, 184, 0.14)',

  /* ---- Accent (indigo / violet) --------------------------------------- */
  accent: '#6366F1',
  accentLight: '#818CF8',
  /** Translucent accent used for the "active tool" pill. */
  accentSoft: 'rgba(99, 102, 241, 0.16)',

  /* ---- Text ----------------------------------------------------------- */
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',

  /* ---- Canvas --------------------------------------------------------- */
  /** Default white canvas so drawn colours are clearly visible. */
  canvasLight: '#FFFFFF',
  /** Warm sketch paper option. */
  canvasWarm: '#FEF9EF',
  /** Soft mint/blueprint paper option. */
  canvasMint: '#ECFDF5',
  /** Optional dark canvas. */
  canvasDark: '#0F172A',
  /** Deep OLED black canvas option. */
  canvasBlack: '#020617',
  /** 1px ring drawn around the canvas card. */
  canvasBorder: 'rgba(148, 163, 184, 0.18)',

  /* ---- States --------------------------------------------------------- */
  /** Colour for buttons that are currently unusable (e.g. Undo with no history). */
  disabled: '#3B4763',
  danger: '#EF4444',
  success: '#22C55E',
  /** Icon button background. */
  iconBg: 'rgba(148, 163, 184, 0.10)',
  /** Full-screen modal backdrop. */
  overlay: 'rgba(3, 7, 18, 0.96)',

  /* ---- Drawing palette offered in the colour picker ------------------- */
  palette: [
    '#111827', // near-black
    '#6B7280', // grey
    '#EF4444', // red
    '#F97316', // orange
    '#FACC15', // yellow
    '#22C55E', // green
    '#14B8A6', // teal
    '#0EA5E9', // sky blue
    '#2563EB', // blue
    '#6366F1', // indigo
    '#8B5CF6', // violet
    '#EC4899', // pink
    '#A16207', // brown
    '#FFFFFF', // white
  ],

  /* ---- Curated canvas backgrounds ------------------------------------- */
  canvasPresets: [
    { id: 'white', label: 'White', color: '#FFFFFF', dark: false },
    { id: 'warm', label: 'Warm Paper', color: '#FEF9EF', dark: false },
    { id: 'mint', label: 'Soft Mint', color: '#ECFDF5', dark: false },
    { id: 'slate', label: 'Slate Dark', color: '#0F172A', dark: true },
    { id: 'black', label: 'Pitch Black', color: '#020617', dark: true },
  ],
} as const;

export type AppColors = typeof colors;
