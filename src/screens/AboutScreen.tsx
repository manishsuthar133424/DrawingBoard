/**
 * AboutScreen — displays app branding (logo, name, version) and the project team.
 */
import { Feather } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '../components/IconButton';
import { TeamMemberCard } from '../components/TeamMemberCard';
import { APP_INFO, TEAM_MEMBERS } from '../constants/appInfo';
import { colors, fontSize, radius, spacing } from '../theme';
import type { RootStackParamList } from '../types';
import { selectionFeedback } from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'About'>;

export function AboutScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();

  const handleBack = () => {
    selectionFeedback();
    navigation.goBack();
  };

  return (
    <View style={styles.screen}>
      {/* ---- App bar -------------------------------------------------- */}
      <View style={[styles.appBar, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.appBarSide}>
          <IconButton
            name="arrow-left"
            onPress={handleBack}
            accessibilityLabel="Back to My Drawings"
          />
        </View>
        <Text style={styles.title} numberOfLines={1}>
          About
        </Text>
        <View style={styles.appBarSide} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ---- App identity card (logo, name, version) ---------------- */}
        <View style={styles.brandCard}>
          <View style={styles.logoFrame}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.logoImage}
              resizeMode="cover"
              accessibilityLabel={`${APP_INFO.name} logo`}
            />
          </View>
          <Text style={styles.appName}>{APP_INFO.name}</Text>
          <View style={styles.versionPill}>
            <Text style={styles.versionText}>Version {APP_INFO.version}</Text>
          </View>
          <Text style={styles.tagline}>{APP_INFO.tagline}</Text>
        </View>

        {/* ---- Developers section ------------------------------------- */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Developers</Text>
          <View style={styles.memberList}>
            {TEAM_MEMBERS.map((member) => (
              <TeamMemberCard key={member.id} member={member} />
            ))}
          </View>
        </View>

        {/* ---- Footer info card --------------------------------------- */}
        {/* <View style={styles.footerCard}>
          <Feather name="layers" size={16} color={colors.accentLight} />
          <Text style={styles.footerText}>
            Built with React Native &amp; Expo for smooth mobile sketching.
          </Text>
        </View> */}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  appBarSide: {
    width: 48,
    alignItems: 'flex-start',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    color: colors.textPrimary,
    fontSize: fontSize.lg,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.lg,
  },
  brandCard: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  logoFrame: {
    width: 96,
    height: 96,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  logoImage: {
    width: '100%',
    height: '100%',
    // Crop the thin outer black border of logo.png so the squircle fills the frame cleanly.
    transform: [{ scale: 1.07 }],
  },
  appName: {
    color: colors.textPrimary,
    fontSize: fontSize.xl,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  versionPill: {
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  versionText: {
    color: colors.accentLight,
    fontSize: fontSize.xs,
    fontWeight: '600',
  },
  tagline: {
    marginTop: spacing.md,
    textAlign: 'center',
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    paddingHorizontal: spacing.xs,
  },
  memberList: {
    gap: spacing.sm,
  },
  footerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  footerText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
});
