/**
 * Layout tokens: spacing, corner radii, font sizes and the brush size presets.
 * Using tokens instead of magic numbers keeps the UI consistent.
 */

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 22,
  xxl: 28,
} as const;

/**
 * Brush thickness presets (in px) shown in the "Size:" row.
 * The index in this array is what we store as the selected size.
 */
export const PEN_SIZES = [2, 4, 8, 14, 22] as const;

/** The eraser has its own, larger set of radii. */
export const ERASER_SIZES = [10, 18, 28, 40, 56] as const;

/** Quick brush opacity presets shown in the studio brush bar. */
export const OPACITY_PRESETS = [1, 0.7, 0.4] as const;

/** Default opacity applied when the highlighter tool is selected. */
export const HIGHLIGHTER_DEFAULT_OPACITY = 0.38;

/** Minimum finger movement (px) before a new point is appended to a stroke. */
export const MIN_POINT_DISTANCE = 1.5;
