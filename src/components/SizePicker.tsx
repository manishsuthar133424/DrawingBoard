/**
 * SizePicker — the brush thickness, dash style, shape fill, and opacity row.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, OPACITY_PRESETS, radius, spacing } from '../theme';

interface SizePickerProps {
  sizes: readonly number[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  previewColor?: string;
  opacity?: number;
  onSelectOpacity?: (opacity: number) => void;
  dashed?: boolean;
  onToggleDashed?: () => void;
  showFillToggle?: boolean;
  fillShape?: boolean;
  onToggleFill?: () => void;
  isEraser?: boolean;
}

export function SizePicker({
  sizes,
  selectedIndex,
  onSelect,
  previewColor = colors.accent,
  opacity = 1,
  onSelectOpacity,
  dashed = false,
  onToggleDashed,
  showFillToggle = false,
  fillShape = false,
  onToggleFill,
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

      {!isEraser ? (
        <View style={styles.chipsGroup}>
          {showFillToggle && onToggleFill ? (
            <Pressable
              onPress={onToggleFill}
              style={[styles.chip, fillShape && styles.chipActive]}
              accessibilityRole="button"
              accessibilityLabel={fillShape ? 'Filled shape enabled' : 'Outline shape'}
            >
              <Text style={[styles.chipText, fillShape && styles.chipTextActive]}>Fill</Text>
            </Pressable>
          ) : null}

          {onToggleDashed ? (
            <Pressable
              onPress={onToggleDashed}
              style={[styles.chip, dashed && styles.chipActive]}
              accessibilityRole="button"
              accessibilityLabel={dashed ? 'Dashed stroke' : 'Solid stroke'}
            >
              <Text style={[styles.chipText, dashed && styles.chipTextActive]}>Dash</Text>
            </Pressable>
          ) : null}

          {onSelectOpacity
            ? OPACITY_PRESETS.map((preset) => {
                const isSelected = Math.abs(opacity - preset) < 0.05;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => onSelectOpacity(preset)}
                    style={[styles.chip, isSelected && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Opacity ${Math.round(preset * 100)} percent`}
                  >
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                      {Math.round(preset * 100)}%
                    </Text>
                  </Pressable>
                );
              })
            : null}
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
    marginRight: 2,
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
    marginRight: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: 28,
    height: 28,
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
  chipsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chip: {
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipText: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '700',
  },
  chipTextActive: {
    color: colors.accentLight,
  },
});
