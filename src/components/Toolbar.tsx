/**
 * Toolbar — the row of main actions under the app bar.
 *
 * Layout (matching the reference design):
 *
 *   [ Undo ] [ Redo ]  |  [ Pen ] [ Eraser ]  |  [ Preview ] [ Share ]
 *
 * Undo/Redo are dimmed when there is nothing left in the history, and the
 * currently selected tool is drawn as a solid accent "pill".
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { ToolType } from '../types';
import { IconButton } from './IconButton';

interface ToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Currently active tool. */
  tool: ToolType;
  onChangeTool: (tool: ToolType) => void;
  onPreview: () => void;
  onShare: () => void;
  /** When the canvas is empty, Preview and Share are disabled. */
  hasContent: boolean;
}

export function Toolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  tool,
  onChangeTool,
  onPreview,
  onShare,
  hasContent,
}: ToolbarProps) {
  return (
    <View style={styles.container}>
      {/* ---- History -------------------------------------------------- */}
      <View style={styles.group}>
        <IconButton
          name="rotate-ccw"
          onPress={onUndo}
          disabled={!canUndo}
          accessibilityLabel="Undo"
        />
        <IconButton
          name="rotate-cw"
          onPress={onRedo}
          disabled={!canRedo}
          accessibilityLabel="Redo"
        />
      </View>

      <View style={styles.divider} />

      {/* ---- Tools ---------------------------------------------------- */}
      <View style={styles.group}>
        <IconButton
          name="edit-2"
          label="Pen"
          active={tool === 'pen'}
          onPress={() => onChangeTool('pen')}
          accessibilityLabel="Pen tool"
        />
        <IconButton
          name={{ set: 'material', name: 'eraser' }}
          label="Eraser"
          active={tool === 'eraser'}
          onPress={() => onChangeTool('eraser')}
          accessibilityLabel="Eraser tool"
        />
      </View>

      <View style={styles.divider} />

      {/* ---- Output --------------------------------------------------- */}
      <View style={styles.group}>
        <IconButton
          name="eye"
          onPress={onPreview}
          disabled={!hasContent}
          accessibilityLabel="Preview drawing"
        />
        <IconButton
          name="share-2"
          onPress={onShare}
          disabled={!hasContent}
          accessibilityLabel="Share drawing"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // Thin vertical rule that separates the three logical groups.
  divider: {
    width: 1,
    height: 24,
    borderRadius: radius.sm,
    backgroundColor: colors.border,
    marginHorizontal: spacing.sm,
  },
});
