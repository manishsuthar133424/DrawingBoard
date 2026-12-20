/**
 * Toolbar — top studio action bar under the app bar.
 *
 * Groups:
 *   [ Undo ] [ Redo ]  |  [ Mirror ] [ Grid ]  |  [ Preview ] [ Share ]
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import type { GridMode, SymmetryMode } from '../types';
import { IconButton } from './IconButton';

interface ToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  symmetry: SymmetryMode;
  onCycleSymmetry: () => void;
  gridMode: GridMode;
  onCycleGrid: () => void;
  onPreview: () => void;
  onReplay: () => void;
  onShare: () => void;
  hasContent: boolean;
}

const SYMMETRY_LABELS: Record<SymmetryMode, string | undefined> = {
  off: undefined,
  horizontal: '2x',
  quad: '4x',
};

const GRID_LABELS: Record<GridMode, string | undefined> = {
  none: undefined,
  dots: 'Dot',
  grid: 'Box',
};

export function Toolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  symmetry,
  onCycleSymmetry,
  gridMode,
  onCycleGrid,
  onPreview,
  onReplay,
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
          size={18}
          style={styles.compactBtn}
          accessibilityLabel="Undo"
        />
        <IconButton
          name="rotate-cw"
          onPress={onRedo}
          disabled={!canRedo}
          size={18}
          style={styles.compactBtn}
          accessibilityLabel="Redo"
        />
      </View>

      <View style={styles.divider} />

      {/* ---- Studio guides (Mirror symmetry & Grid) ------------------- */}
      <View style={styles.group}>
        <IconButton
          name="columns"
          label={SYMMETRY_LABELS[symmetry]}
          active={symmetry !== 'off'}
          onPress={onCycleSymmetry}
          size={17}
          style={symmetry === 'off' ? styles.compactBtn : styles.compactPill}
          accessibilityLabel={`Mirror symmetry: ${symmetry}`}
        />
        <IconButton
          name="grid"
          label={GRID_LABELS[gridMode]}
          active={gridMode !== 'none'}
          onPress={onCycleGrid}
          size={17}
          style={gridMode === 'none' ? styles.compactBtn : styles.compactPill}
          accessibilityLabel={`Canvas grid: ${gridMode}`}
        />
      </View>

      <View style={styles.divider} />

      {/* ---- Output --------------------------------------------------- */}
      <View style={styles.group}>
        <IconButton
          name="eye"
          onPress={onPreview}
          disabled={!hasContent}
          size={18}
          style={styles.compactBtn}
          accessibilityLabel="Preview drawing"
        />
        <IconButton
          name="play"
          onPress={onReplay}
          disabled={!hasContent}
          size={17}
          style={styles.compactBtn}
          accessibilityLabel="Watch drawing replay video"
        />
        <IconButton
          name="share-2"
          onPress={onShare}
          disabled={!hasContent}
          size={18}
          style={styles.compactBtn}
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
    gap: 2,
  },
  compactBtn: {
    width: 34,
    height: 36,
  },
  compactPill: {
    height: 36,
    paddingHorizontal: spacing.sm,
  },
  divider: {
    width: 1,
    height: 22,
    borderRadius: radius.sm,
    backgroundColor: colors.border,
    marginHorizontal: spacing.xs,
  },
});
