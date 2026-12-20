/**
 * PreviewModal — full-screen "clean" view of the drawing with stroke stats and Share action.
 */
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';
import { Stroke } from '../types';
import { CanvasArtwork } from './CanvasArtwork';

interface PreviewModalProps {
  visible: boolean;
  strokes: Stroke[];
  /** Size of the canvas the drawing was made on (keeps the aspect ratio). */
  canvasWidth: number;
  canvasHeight: number;
  /** Canvas background colour, so the preview looks exactly like the canvas. */
  background: string;
  onShare?: () => void;
  onClose: () => void;
}

export function PreviewModal({
  visible,
  strokes,
  canvasWidth,
  canvasHeight,
  background,
  onShare,
  onClose,
}: PreviewModalProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const sidePadding = spacing.xl * 2;
  const verticalPadding = 160;
  const maxWidth = Math.max(1, screenWidth - sidePadding);
  const maxHeight = Math.max(1, screenHeight - verticalPadding);
  const ratio = canvasWidth > 0 && canvasHeight > 0 ? canvasWidth / canvasHeight : 3 / 4;

  let boxWidth = maxWidth;
  let boxHeight = boxWidth / ratio;
  if (boxHeight > maxHeight) {
    boxHeight = maxHeight;
    boxWidth = boxHeight * ratio;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close preview">
        <View style={styles.topMeta}>
          <Text style={styles.hint}>Preview</Text>
          <Text style={styles.count}>
            {strokes.length} {strokes.length === 1 ? 'stroke' : 'strokes'}
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { width: boxWidth, height: boxHeight, backgroundColor: background },
          ]}
        >
          <CanvasArtwork
            strokes={strokes}
            width={boxWidth}
            height={boxHeight}
            designWidth={canvasWidth}
            designHeight={canvasHeight}
            preserveAspectRatio="xMidYMid meet"
          />
        </View>

        {onShare ? (
          <Pressable
            style={({ pressed }) => [styles.sharePill, pressed && styles.pressed]}
            onPress={() => {
              onClose();
              onShare();
            }}
          >
            <Feather name="share-2" size={16} color={colors.textPrimary} />
            <Text style={styles.shareText}>Share PNG</Text>
          </Pressable>
        ) : null}

        <Pressable style={styles.closeButton} onPress={onClose} hitSlop={10}>
          <Feather name="x" size={22} color={colors.textPrimary} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topMeta: {
    position: 'absolute',
    top: 52,
    alignItems: 'center',
    gap: 2,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: '600',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  count: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
    fontWeight: '500',
  },
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.canvasBorder,
  },
  sharePill: {
    position: 'absolute',
    bottom: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  shareText: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
  closeButton: {
    position: 'absolute',
    top: 48,
    right: spacing.xl,
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.iconBg,
  },
});
