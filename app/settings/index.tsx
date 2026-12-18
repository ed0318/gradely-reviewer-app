import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Eyebrow } from '@/components/Eyebrow';
import { Icon } from '@/components/Icon';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { isEarnPointsOn } from '@/features/points/earnPointsSwitch';
import { DevAdSwitch } from '@/features/account/components/settings/DevAdSwitch';
import { DevOfflineSwitch } from '@/features/account/components/settings/DevOfflineSwitch';
import { AppSection } from '@/features/account/components/settings/AppSection';
import { FromGradelySection } from '@/features/account/components/settings/FromGradelySection';
import { HelpSection } from '@/features/account/components/settings/HelpSection';
import { SettingsRows } from '@/features/account/components/settings/SettingsRows';
import { useSignOut } from '@/features/account/hooks/useSignOut';
import { resolvePhotoUri } from '@/features/account/profilePhoto';
import { YourDataSection } from '@/features/backup/components/YourDataSection';
import { TourScrollContext, useScrollViewScroller } from '@/features/tour/TourScrollContext';
import { TourTarget } from '@/features/tour/TourTarget';
import { StudyGoalsSection } from '@/features/study/components/StudyGoalsSection';
import { MusicSettingsSection } from '@/features/music/components/MusicSettingsSection';
import { EducationLevelSection } from '@/features/educationLevel/components/EducationLevelSection';
import { NotificationsSection } from '@/features/points/components/NotificationsSection';
import { formatPoints } from '@/lib/pointUnits';
import { buildFullName, buildInitials } from '@/lib/personName';
import { useSignedInSession } from '@/state/AccountProvider';
import { usePoints } from '@/state/PointsProvider';
import { color, font, radius, space } from '@/theme/theme';

/** gradely-app's Settings: the profile card, the account rows, folded groups, then Logout. */
export default function SettingsScreen() {
  const router = useRouter();
  const { profile } = useSignedInSession();
  const { balanceUnits } = usePoints();
  const signOut = useSignOut();
  // The tour's Study goals and Your data steps scroll this to the group when it is below the fold.
  const scrollRef = useRef<ScrollView>(null);
  const tourScroller = useScrollViewScroller(scrollRef);
  const fullName = buildFullName(profile.firstName, profile.lastName);

  return (
    <Screen>
      <PushedScreenHeader backLabel="Back" eyebrow="ACCOUNT" title="Settings" />
      <TourScrollContext.Provider value={tourScroller}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Pressable style={styles.profileCard} onPress={() => router.push('/settings/profile')} accessibilityRole="button" accessibilityLabel={`Your profile: ${fullName}`}>
            <Avatar uri={resolvePhotoUri(profile.photoPath) ?? undefined} initials={buildInitials(profile.firstName, profile.lastName)} size={46} />
            <View style={styles.profileText}>
              <Text style={styles.profileName}>{fullName}</Text>
              <Text style={styles.profileMeta} numberOfLines={1}>
                {profile.email}
              </Text>
            </View>
            <Icon name="chevronRight" size={19} color={color.chevron} />
          </Pressable>

          <Card style={styles.group}>
            <SettingsRows
              rows={[
                { icon: 'points', label: 'Points & history', value: balanceUnits === null ? '–' : formatPoints(balanceUnits), onPress: () => router.push('/points/history') },
              ]}
            />
          </Card>

          <Eyebrow label="SETTINGS" />
          <FromGradelySection />
          <NotificationsSection />
          <StudyGoalsSection />
          <MusicSettingsSection />
          <EducationLevelSection />
          <TourTarget id="settings.backup">
            <YourDataSection />
          </TourTarget>
          <HelpSection />
          <AppSection />

          <DevOfflineSwitch />
          {isEarnPointsOn && <DevAdSwitch />}

          <View style={styles.sectionSpacer} />
          <View style={styles.logoutRule} />
          <Pressable style={({ pressed }) => [styles.logout, pressed && { opacity: 0.7 }]} onPress={signOut} accessibilityRole="button">
            <Text style={styles.logoutLabel}>Logout</Text>
          </Pressable>
        </ScrollView>
      </TourScrollContext.Provider>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    paddingHorizontal: 18,
    marginBottom: space.section,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  profileText: { flex: 1, minWidth: 0 },
  profileName: { fontFamily: font.rowTitle, fontSize: 16, color: color.ink },
  profileMeta: { fontFamily: font.rowSubtitle, fontSize: 12, color: color.inkMuted, marginTop: 3 },
  group: { marginBottom: space.section },
  // SettingsSection leaves 10 under itself; this tops that up to a full section gap.
  sectionSpacer: { height: space.section - 10 },
  logoutRule: { height: 1, backgroundColor: color.line, marginHorizontal: -space.gutter, marginTop: 4, marginBottom: space.section },
  logout: { height: 50, borderRadius: radius.card, backgroundColor: color.rustTint, alignItems: 'center', justifyContent: 'center' },
  logoutLabel: { fontFamily: font.rowTitle, fontSize: 15, color: color.rust },
});
