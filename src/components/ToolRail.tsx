/**
 * ToolRail — horizontal scrollable row of drawing tools.
 */
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { spacing } from '../theme';
import type { ToolType } from '../types';
import { IconButton, IconSpec } from './IconButton';

interface ToolRailProps {
  tool: ToolType;
  onChangeTool: (tool: ToolType) => void;
}

const TOOL_ITEMS: ReadonlyArray<{ id: ToolType; label: string; icon: IconSpec }> = [
  { id: 'pen', label: 'Pen', icon: 'edit-2' },
  { id: 'highlighter', label: 'Marker', icon: 'edit-3' },
  { id: 'line', label: 'Line', icon: 'minus' },
  { id: 'arrow', label: 'Arrow', icon: 'arrow-up-right' },
  { id: 'rect', label: 'Rect', icon: 'square' },
  { id: 'circle', label: 'Circle', icon: 'circle' },
  { id: 'triangle', label: 'Triangle', icon: 'triangle' },
  { id: 'eraser', label: 'Eraser', icon: { set: 'material', name: 'eraser' } },
];

export function ToolRail({ tool, onChangeTool }: ToolRailProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      {TOOL_ITEMS.map((item) => (
        <IconButton
          key={item.id}
          name={item.icon}
          label={item.label}
          active={tool === item.id}
          size={16}
          onPress={() => onChangeTool(item.id)}
          accessibilityLabel={`${item.label} tool`}
          style={styles.toolButton}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    gap: spacing.xs,
  },
  toolButton: {
    height: 36,
    paddingHorizontal: spacing.md,
  },
});
