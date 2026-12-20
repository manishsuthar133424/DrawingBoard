/**
 * ColorPicker — the "Color:" row.
 *
 * A horizontally scrollable list of colour circles. The active colour is
 * wrapped in an accent ring so it is obvious which one is selected.
 */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';

interface ColorPickerProps {
  /** Colours to show. */
  palette: readonly string[];
  /** Currently selected colour (hex). */
  selected: string;
  /** Called with the tapped colour. */
  onSelect: (color: string) => void;
  /** Optional label, defaults to "Color:". */
  label?: string;
}

export function ColorPicker({
  palette,
  selected,
  onSelect,
  label = 'Color:',
}: ColorPickerProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        // Keeps the tap gesture from being stolen by the parent screen.
        keyboardShouldPersistTaps="handled"
      >
        {palette.map((color) => {
          const isSelected = color.toLowerCase() === selected.toLowerCase();

          return (
            <Pressable
              key={color}
              onPress={() => onSelect(color)}
              hitSlop={6}
              style={[styles.ring, isSelected && styles.ringActive]}
              accessibilityRole="button"
              accessibilityLabel={`Colour ${color}`}
              accessibilityState={{ selected: isSelected }}
            >
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: color },
                  // White (and other very light colours) need a hairline border
                  // so they do not disappear against the dark background.
                  isSelected ? styles.swatchActive : styles.swatchIdle,
                ]}
              />
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  label: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    marginRight: spacing.sm,
    fontWeight: '600',
  },
  scrollContent: {
    alignItems: 'center',
    paddingRight: spacing.md,
  },
  // The outer ring (becomes the accent ring when selected).
  ring: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    marginRight: spacing.xs + 2,
  },
  ringActive: {
    borderColor: colors.accent,
  },
  swatch: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
  },
  swatchIdle: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  swatchActive: {
    width: 24,
    height: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
});
