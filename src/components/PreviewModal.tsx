/**
 * PreviewModal — full-screen "clean" view of the drawing.
 *
 * Opened from the toolbar's eye icon. It renders the exact same strokes as the
 * canvas (through <CanvasArtwork />) but with no toolbars, so the artwork fills
 * the screen. Tapping anywhere — or the close button, or the phone's back
 * button — dismisses it.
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
  onClose: () => void;
}

export function PreviewModal({
  visible,
  strokes,
  canvasWidth,
  canvasHeight,
  background,
  onClose,
}: PreviewModalProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  // Work out the biggest box that fits the screen while keeping the canvas
  // aspect ratio, so the drawing is never stretched or cropped.
  const sidePadding = spacing.xl * 2;
  const verticalPadding = 140;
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
      // Android hardware back button closes the preview.
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close preview">
        <Text style={styles.hint}>Preview</Text>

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
            // Scale the picture down without distorting it.
            preserveAspectRatio="xMidYMid meet"
          />
        </View>

        {/* The close button is its own Pressable, so it handles the touch and
            the backdrop press does not also fire. */}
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
  hint: {
    position: 'absolute',
    top: 64,
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: '600',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.canvasBorder,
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
