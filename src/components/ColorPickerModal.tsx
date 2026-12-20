/**
 * ColorPickerModal — custom Color Studio modal with interactive HSL sliders,
 * curated theme palettes, and recent colours.
 */
import { Feather } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';

interface ColorPickerModalProps {
  visible: boolean;
  initialColor: string;
  recentColors: string[];
  onSelect: (color: string) => void;
  onClose: () => void;
}

const HUE_STOPS = [
  '#FF0000',
  '#FF8000',
  '#FFFF00',
  '#80FF00',
  '#00FF00',
  '#00FF80',
  '#00FFFF',
  '#0080FF',
  '#0000FF',
  '#8000FF',
  '#FF00FF',
  '#FF0080',
];

const CURATED_GROUPS = [
  {
    title: 'Neon',
    swatches: ['#00F5D4', '#00BBF9', '#9B5DE5', '#F15BB5', '#FEE440', '#FF4D6D'],
  },
  {
    title: 'Pastel',
    swatches: ['#FDE2E4', '#FAD2E1', '#E2ECE9', '#BEE1E6', '#CDDafd', '#FFF1E6'],
  },
  {
    title: 'Earth',
    swatches: ['#6B4F4B', '#A47148', '#D4A373', '#606C38', '#283618', '#BC6C25'],
  },
];

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    [r, g, b] = [c, x, 0];
  } else if (h < 120) {
    [r, g, b] = [x, c, 0];
  } else if (h < 180) {
    [r, g, b] = [0, c, x];
  } else if (h < 240) {
    [r, g, b] = [0, x, c];
  } else if (h < 300) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return { h: 240, s: 80, l: 60 };
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) {
    h = (g - b) / d + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  return {
    h: Math.round(h * 60),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

interface SliderTrackProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  trackStops: string[];
  thumbColor: string;
  onChange: (next: number) => void;
}

function SliderTrack({
  label,
  value,
  min,
  max,
  unit = '',
  trackStops,
  thumbColor,
  onChange,
}: SliderTrackProps) {
  const trackRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const metricsRef = useRef({ left: 0, width: 1 });

  const updateFromPageX = (pageX: number) => {
    const { left, width } = metricsRef.current;
    const ratio = Math.max(0, Math.min(1, (pageX - left) / Math.max(1, width)));
    onChange(Math.round(min + ratio * (max - min)));
  };

  const handleGrant = (e: GestureResponderEvent) => {
    const pageX = e.nativeEvent.pageX;
    trackRef.current?.measureInWindow((x: number, _y: number, w: number) => {
      metricsRef.current = { left: x, width: w };
      updateFromPageX(pageX);
    });
  };

  const handleMove = (e: GestureResponderEvent) => {
    updateFromPageX(e.nativeEvent.pageX);
  };

  const percent = ((value - min) / Math.max(1, max - min)) * 100;

  return (
    <View style={styles.sliderBlock}>
      <View style={styles.sliderHeader}>
        <Text style={styles.sliderLabel}>{label}</Text>
        <Text style={styles.sliderValue}>
          {value}
          {unit}
        </Text>
      </View>
      <View
        ref={trackRef}
        style={styles.track}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={handleGrant}
        onResponderMove={handleMove}
      >
        <View style={styles.trackSegments}>
          {trackStops.map((stop, idx) => (
            <View key={idx} style={[styles.trackSeg, { backgroundColor: stop }]} />
          ))}
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: `${percent}%`,
              backgroundColor: thumbColor,
            },
          ]}
        />
      </View>
    </View>
  );
}

export function ColorPickerModal({
  visible,
  initialColor,
  recentColors,
  onSelect,
  onClose,
}: ColorPickerModalProps) {
  const [hsl, setHsl] = useState(() => hexToHsl(initialColor));

  useEffect(() => {
    if (visible) {
      setHsl(hexToHsl(initialColor));
    }
  }, [visible, initialColor]);

  const currentHex = useMemo(() => hslToHex(hsl.h, hsl.s, hsl.l), [hsl]);

  const satStops = useMemo(
    () => [hslToHex(hsl.h, 0, hsl.l), hslToHex(hsl.h, 50, hsl.l), hslToHex(hsl.h, 100, hsl.l)],
    [hsl.h, hsl.l],
  );
  const lightStops = useMemo(
    () => [hslToHex(hsl.h, hsl.s, 10), hslToHex(hsl.h, hsl.s, 50), hslToHex(hsl.h, hsl.s, 92)],
    [hsl.h, hsl.s],
  );

  const handleApply = (hex: string) => {
    onSelect(hex);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.header}>
            <Text style={styles.title}>Color Studio</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Feather name="x" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {/* Live colour preview */}
            <View style={styles.previewRow}>
              <View style={[styles.previewSwatch, { backgroundColor: currentHex }]} />
              <View style={styles.previewInfo}>
                <Text style={styles.previewHex}>{currentHex}</Text>
                <Text style={styles.previewHsl}>
                  H {hsl.h}° • S {hsl.s}% • L {hsl.l}%
                </Text>
              </View>
              <Pressable
                onPress={() => handleApply(currentHex)}
                style={({ pressed }) => [styles.applyBtn, pressed && styles.pressed]}
              >
                <Text style={styles.applyText}>Use Color</Text>
              </Pressable>
            </View>

            {/* Interactive HSL Sliders */}
            <SliderTrack
              label="Hue"
              value={hsl.h}
              min={0}
              max={359}
              unit="°"
              trackStops={HUE_STOPS}
              thumbColor={hslToHex(hsl.h, 100, 50)}
              onChange={(h) => setHsl((prev) => ({ ...prev, h }))}
            />
            <SliderTrack
              label="Saturation"
              value={hsl.s}
              min={0}
              max={100}
              unit="%"
              trackStops={satStops}
              thumbColor={currentHex}
              onChange={(s) => setHsl((prev) => ({ ...prev, s }))}
            />
            <SliderTrack
              label="Brightness"
              value={hsl.l}
              min={5}
              max={95}
              unit="%"
              trackStops={lightStops}
              thumbColor={currentHex}
              onChange={(l) => setHsl((prev) => ({ ...prev, l }))}
            />

            {/* Recent colours */}
            {recentColors.length > 0 ? (
              <View style={styles.groupBlock}>
                <Text style={styles.groupTitle}>Recent</Text>
                <View style={styles.swatchRow}>
                  {recentColors.map((c) => (
                    <Pressable
                      key={c}
                      onPress={() => handleApply(c)}
                      style={[styles.miniSwatch, { backgroundColor: c }]}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {/* Curated Harmony Swatches */}
            {CURATED_GROUPS.map((group) => (
              <View key={group.title} style={styles.groupBlock}>
                <Text style={styles.groupTitle}>{group.title}</Text>
                <View style={styles.swatchRow}>
                  {group.swatches.map((hex) => (
                    <Pressable
                      key={hex}
                      onPress={() => handleApply(hex)}
                      style={[styles.miniSwatch, { backgroundColor: hex }]}
                    />
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 7, 18, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '80%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  body: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm + 2,
    gap: spacing.md,
  },
  previewSwatch: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  previewInfo: {
    flex: 1,
  },
  previewHex: {
    color: colors.textPrimary,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  previewHsl: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    marginTop: 2,
  },
  applyBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  applyText: {
    color: colors.textPrimary,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
  sliderBlock: {
    gap: 6,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sliderLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  sliderValue: {
    color: colors.textPrimary,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  track: {
    height: 22,
    borderRadius: radius.pill,
    justifyContent: 'center',
    overflow: 'visible',
  },
  trackSegments: {
    height: 14,
    borderRadius: radius.pill,
    overflow: 'hidden',
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.border,
  },
  trackSeg: {
    flex: 1,
    height: '100%',
  },
  thumb: {
    position: 'absolute',
    marginLeft: -10,
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    borderWidth: 2.5,
    borderColor: colors.textPrimary,
  },
  groupBlock: {
    gap: spacing.xs,
  },
  groupTitle: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  miniSwatch: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
});
