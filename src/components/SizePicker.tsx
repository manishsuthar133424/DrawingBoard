/**
 * SizePicker — the "Size:" row of brush-thickness dots.
 *
 * Each preset is rendered as a dot whose diameter is proportional to the real
 * brush size (so the user can see what they are choosing). The selected dot is
 * surrounded by an accent-coloured ring.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';

interface SizePickerProps {
  /** Available brush sizes in px. */
  sizes: readonly number[];
  /** Index of the currently selected size. */
  selectedIndex: number;
  /** Called with the index of the tapped size. */
  onSelect: (index: number) => void;
  /** Optional label, defaults to "Size:". */
  label?: string;
}

export function SizePicker({ sizes, selectedIndex, onSelect, label = 'Size:' }: SizePickerProps) {
  // Largest preset is used to normalise the dot diameters into a 7..22 px band
  // so that even the biggest eraser still fits inside the row.
  const maxSize = Math.max(...sizes);
  const dotDiameter = (size: number) => 7 + (size / maxSize) * 15;

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>

      {sizes.map((size, index) => {
        const isSelected = index === selectedIndex;
        const d = dotDiameter(size);

        return (
          <Pressable
            key={size}
            onPress={() => onSelect(index)}
            // Generous hit area so small dots are still easy to tap.
            hitSlop={8}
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
                  backgroundColor: isSelected ? colors.accent : colors.textSecondary,
                }}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  label: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    marginRight: spacing.md,
    fontWeight: '600',
  },
  item: {
    marginRight: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 34x34 invisible-to-visible circle that becomes the accent ring when active.
  ring: {
    width: 34,
    height: 34,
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
});
