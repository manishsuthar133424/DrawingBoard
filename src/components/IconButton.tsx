/**
 * IconButton — the single button primitive used all over the app.
 *
 * It supports the two shapes the design needs:
 *  - icon-only square buttons (undo, redo, preview, share, …)
 *  - pill buttons with a text label (the Pen / Eraser tools)
 *
 * Centralising it means the "active" (accent pill) and "disabled" (dimmed)
 * looks are defined exactly once, which matches the reference mock-up.
 *
 * Two icon fonts are supported: Feather by default, and MaterialCommunityIcons
 * for the handful of glyphs Feather does not ship (currently just the eraser).
 */
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';

type FeatherName = React.ComponentProps<typeof Feather>['name'];
type MaterialName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];




/**
 * Either a plain Feather icon name …
 *   name="eye"
 * … or an explicit request for the Material set:
 *   name={{ set: 'material', name: 'eraser' }}
 */
export type IconSpec = FeatherName | { set: 'material'; name: MaterialName };

interface IconButtonProps {
  /** Which icon to render (see {@link IconSpec}). */
  name: IconSpec;
  /** Press handler. */
  onPress: () => void;
  /** Optional text label; when present the button becomes a pill. */
  label?: string;
  /** Highlight the button with the accent pill (for the selected tool). */
  active?: boolean;
  /** Dim the button and block presses (for undo/redo with empty history). */
  disabled?: boolean;
  /** Icon size in px. */
  size?: number;
  /** Extra style for the outer container. */
  style?: StyleProp<ViewStyle>;
  /** Accessibility label announced by screen readers. */
  accessibilityLabel?: string;
}

export function IconButton({
  name,
  onPress,
  label,
  active = false,
  disabled = false,
  size = 20,
  style,
  accessibilityLabel,
}: IconButtonProps) {
  // Active buttons use the accent colour, disabled ones are dimmed out.
  const tint = active ? colors.accentLight : colors.textSecondary;

  // `typeof name === 'string'` also narrows the TypeScript union for us.
  const icon =
    typeof name === 'string' ? (
      <Feather name={name} size={size} color={tint} />
    ) : (
      <MaterialCommunityIcons name={name.name} size={size} color={tint} />
    );

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      // 8px of extra touch area around every button (Material recommendation).
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label ?? 'button'}
      accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => [
        styles.base,
        label ? styles.pill : styles.square,
        active && styles.active,
        // Slight fade while the finger is held down.
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon}
      {label ? <Text style={[styles.label, { color: tint }]}>{label}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  square: {
    width: 42,
    height: 42,
  },
  pill: {
    height: 42,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  active: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  pressed: {
    opacity: 0.65,
  },
  disabled: {
    opacity: 0.32,
  },
  label: {
    marginLeft: spacing.sm,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
});
