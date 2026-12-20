/**
 * SizePicker — the brush thickness & opacity row with a live brush preview dot.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, OPACITY_PRESETS, radius, spacing } from '../theme';

interface SizePickerProps {
  /** Available brush sizes in px. */
  sizes: readonly number[];
  /** Index of the currently selected size. */
  selectedIndex: number;
  /** Called with the index of the tapped size. */
  onSelect: (index: number) => void;
  /** Active colour for the live brush preview dot. */
  previewColor?: string;
  /** Active opacity (0..1) for the live preview dot. */
  opacity?: number;
  /** Optional handler to change brush opacity. */
  onSelectOpacity?: (opacity: number) => void;
  /** Hides opacity controls when Eraser is active. */
  isEraser?: boolean;
}

export function SizePicker({
  sizes,
  selectedIndex,
  onSelect,
  previewColor = colors.accent,
  opacity = 1,
  onSelectOpacity,
  isEraser = false,
}: SizePickerProps) {
  const maxSize = Math.max(...sizes);
  const dotDiameter = (size: number) => 6 + (size / maxSize) * 14;
  const activeDiameter = dotDiameter(sizes[selectedIndex] ?? sizes[0]);

  return (
    <View style={styles.row}>
      {/* Live brush preview badge */}
      <View style={styles.previewBadge} accessibilityLabel="Brush preview">
        <View
          style={[
            styles.previewDot,
            {
              width: activeDiameter,
              height: activeDiameter,
              borderRadius: activeDiameter / 2,
              backgroundColor: isEraser ? colors.accentSoft : previewColor,
              opacity: isEraser ? 1 : opacity,
              borderColor: isEraser ? colors.accent : 'rgba(255,255,255,0.28)',
            },
          ]}
        />
      </View>

      <View style={styles.sizesGroup}>
        {sizes.map((size, index) => {
          const isSelected = index === selectedIndex;
          const d = dotDiameter(size);

          return (
            <Pressable
              key={size}
              onPress={() => onSelect(index)}
              hitSlop={6}
              style={styles.item}
              accessibilityRole="button"
              accessibilityLabel={`Brush size ${size}`}
              accessibilityState={{ selected: isSelected }}
            >
              <View style={[styles.ring, isSelected && styles.ringActive]}>
                <View
                  style={{
                    width: d,
                    height: d,
                    borderRadius: d / 2,
                    backgroundColor: isSelected ? colors.accentLight : colors.textSecondary,
                  }}
                />
              </View>
            </Pressable>
          );
        })}
      </View>

      {!isEraser && onSelectOpacity ? (
        <View style={styles.opacityGroup}>
          {OPACITY_PRESETS.map((preset) => {
            const isSelected = Math.abs(opacity - preset) < 0.05;
            return (
              <Pressable
                key={preset}
                onPress={() => onSelectOpacity(preset)}
                style={[styles.opacityChip, isSelected && styles.opacityChipActive]}
                accessibilityRole="button"
                accessibilityLabel={`Opacity ${Math.round(preset * 100)} percent`}
              >
                <Text style={[styles.opacityText, isSelected && styles.opacityTextActive]}>
                  {Math.round(preset * 100)}%
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    gap: spacing.xs,
  },
  previewBadge: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
  previewDot: {
    borderWidth: 1,
  },
  sizesGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    marginRight: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  ringActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  opacityGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  opacityChip: {
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  opacityChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  opacityText: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  opacityTextActive: {
    color: colors.accentLight,
  },
});
