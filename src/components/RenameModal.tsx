/**
 * RenameModal — cross-platform modal dialog for renaming a drawing.
 * (Alert.prompt is iOS-only, so a custom modal works identically on Android & iOS.)
 */
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';

interface RenameModalProps {
  visible: boolean;
  initialName: string;
  onCancel: () => void;
  onSave: (name: string) => void;
}

export function RenameModal({ visible, initialName, onCancel, onSave }: RenameModalProps) {
  const [value, setValue] = useState(initialName);

  useEffect(() => {
    if (visible) {
      setValue(initialName);
    }
  }, [visible, initialName]);

  const trimmed = value.trim();

  const handleConfirm = () => {
    if (!trimmed) {
      return;
    }
    onSave(trimmed);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.dialog}>
          <Text style={styles.title}>Rename drawing</Text>
          <TextInput
            value={value}
            onChangeText={setValue}
            placeholder="Enter drawing name"
            placeholderTextColor={colors.textMuted}
            autoFocus
            selectTextOnFocus
            maxLength={50}
            returnKeyType="done"
            onSubmitEditing={handleConfirm}
            style={styles.input}
          />
          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [styles.button, styles.cancelBtn, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              disabled={!trimmed}
              style={({ pressed }) => [
                styles.button,
                styles.saveBtn,
                !trimmed && styles.disabledBtn,
                pressed && trimmed && styles.pressed,
              ]}
            >
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 7, 18, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    color: colors.textPrimary,
    fontSize: fontSize.md,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  button: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
  },
  cancelBtn: {
    backgroundColor: colors.iconBg,
  },
  saveBtn: {
    backgroundColor: colors.accent,
  },
  disabledBtn: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.75,
  },
  cancelText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  saveText: {
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
});
