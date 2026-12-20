/**
 * ColorPicker — scrollable colour swatches with a Custom Color Studio button.
 */
import { Feather } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';

interface ColorPickerProps {
  palette: readonly string[];
  recentColors?: string[];
  selected: string;
  onSelect: (color: string) => void;
  onOpenStudio?: () => void;
  label?: string;
}

export function ColorPicker({
  palette,
  recentColors = [],
  selected,
  onSelect,
  onOpenStudio,
  label = 'Color:',
}: ColorPickerProps) {
  // Merge recent custom colours ahead of the palette without duplicates.
  const allSwatches = useMemo(() => {
    const seen = new Set<string>();
    const combined: string[] = [];
    for (const c of [...recentColors, ...palette]) {
      const key = c.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(c);
      }
    }
    return combined;
  }, [recentColors, palette]);

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>

      {onOpenStudio ? (
        <Pressable
          onPress={onOpenStudio}
          hitSlop={6}
          style={styles.studioBtn}
          accessibilityRole="button"
          accessibilityLabel="Open custom colour studio"
        >
          <Feather name="sliders" size={14} color={colors.accentLight} />
        </Pressable>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {allSwatches.map((color) => {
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
    marginRight: spacing.xs + 2,
    fontWeight: '600',
  },
  studioBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs + 2,
  },
  scrollContent: {
    alignItems: 'center',
    paddingRight: spacing.md,
  },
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
