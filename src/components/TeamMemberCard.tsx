/**
 * TeamMemberCard — displays one developer's initial badge, name, roll number,
 * and optional clickable contact links (email / LinkedIn).
 */
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../theme';
import type { TeamMember } from '../types';
import { selectionFeedback } from '../utils/haptics';

interface TeamMemberCardProps {
  member: TeamMember;
}

type FeatherIconName = React.ComponentProps<typeof Feather>['name'];

interface ContactLink {
  key: string;
  icon: FeatherIconName;
  text: string;
  url: string;
  alertLabel: string;
  accessibilityLabel: string;
}

/**
 * Safely opens an external link (mailto: or https://) and shows a friendly
 * alert if no matching app is installed on the device.
 */
async function openExternalUrl(url: string, label: string) {
  selectionFeedback();
  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert(`Cannot open ${label}`, url);
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert(`Cannot open ${label}`, url);
  }
}

export function TeamMemberCard({ member }: TeamMemberCardProps) {
  const initial = member.name.trim().charAt(0).toUpperCase() || '?';

  const contactLinks: ContactLink[] = [];
  if (member.email) {
    contactLinks.push({
      key: 'email',
      icon: 'mail',
      text: member.email,
      url: `mailto:${member.email}`,
      alertLabel: 'Email',
      accessibilityLabel: `Email ${member.name} at ${member.email}`,
    });
  }
  if (member.linkedinUrl) {
    contactLinks.push({
      key: 'linkedin',
      icon: 'linkedin',
      text: 'LinkedIn Profile',
      url: member.linkedinUrl,
      alertLabel: 'LinkedIn',
      accessibilityLabel: `Open ${member.name}'s LinkedIn profile`,
    });
  }

  return (
    <View
      style={styles.card}
      accessibilityLabel={`${member.name}, Roll number ${member.rollNumber}`}
    >
      <View style={styles.headerRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>

        <View style={styles.details}>
          <Text style={styles.name}>{member.name}</Text>
          <Text style={styles.roll}>Roll No: {member.rollNumber}</Text>
        </View>
      </View>

      {contactLinks.length > 0 ? (
        <View style={styles.linksContainer}>
          {contactLinks.map((item) => (
            <Pressable
              key={item.key}
              onPress={() => openExternalUrl(item.url, item.alertLabel)}
              accessibilityRole="link"
              accessibilityLabel={item.accessibilityLabel}
              style={({ pressed }) => [styles.linkRow, pressed && styles.linkRowPressed]}
            >
              <Feather name={item.icon} size={15} color={colors.accentLight} />
              <Text style={styles.linkText} numberOfLines={1} ellipsizeMode="middle">
                {item.text}
              </Text>
              <Feather name="external-link" size={13} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  avatarText: {
    color: colors.accentLight,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  details: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: colors.textPrimary,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  roll: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '500',
  },
  linksContainer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  linkRowPressed: {
    opacity: 0.7,
  },
  linkText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    fontWeight: '500',
  },
});
