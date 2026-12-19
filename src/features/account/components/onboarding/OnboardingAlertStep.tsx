import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { InfoNote } from '@/components/InfoNote';
import { formatPointsWithUnit, UNITS_PER_EXAM_ITEM } from '@/lib/pointUnits';
import { usePoints } from '@/state/PointsProvider';
import { color, font } from '@/theme/theme';
import type { useOnboarding } from '../../hooks/useOnboarding';
import { describeOnboardingBalance } from '../../onboardingBalanceLine';
import { onboardingStyles } from './onboardingStyles';

const NOTIFICATIONS_OFF_LINE = "Notifications are off for this app, so the alert will not ring. Turn them on in your phone's Settings.";

/** Step 2: the low-points alert, asked before it matters, as gradely-app asks about backups. */
export function OnboardingAlertStep({ onboarding }: { onboarding: ReturnType<typeof useOnboarding> }) {
  // From the balance already on this phone; no line when it was never read.
  const balanceLine = describeOnboardingBalance(usePoints().balanceUnits);
  // iOS has no live regions: say the blocked line aloud, as the music status note does.
  useEffect(() => {
    if (onboarding.isNotificationsBlocked && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(NOTIFICATIONS_OFF_LINE);
  }, [onboarding.isNotificationsBlocked]);
  return (
    <>
      <Text style={onboardingStyles.title} accessibilityRole="header">
        Stay ahead of your points
      </Text>
      {balanceLine && <Text style={styles.balance}>{balanceLine}</Text>}
      <Text style={onboardingStyles.subtitle}>
        Writing topics and questions is free. Each exam costs {formatPointsWithUnit(UNITS_PER_EXAM_ITEM)} per item, so the app can tell you before you
        run low.
      </Text>

      <View style={styles.head}>
        <Text style={onboardingStyles.label}>LOW POINTS ALERT</Text>
        <Pressable
          onPress={onboarding.toggleAlert}
          hitSlop={10}
          accessibilityRole="switch"
          accessibilityLabel="Low points alert"
          accessibilityState={{ checked: onboarding.isAlertOn }}
          style={styles.toggle}
        >
          <Text style={styles.toggleLabel}>{onboarding.isAlertOn ? 'On' : 'Off'}</Text>
        </Pressable>
      </View>
      <View style={[onboardingStyles.card, styles.card]}>
        {onboarding.isAlertOn ? (
          <View style={styles.thresholdRow}>
            <Text style={styles.cardText}>Alert me below</Text>
            <TextInput
              value={onboarding.alertPointsText}
              onChangeText={onboarding.setAlertPointsText}
              keyboardType="number-pad"
              accessibilityLabel="Alert below this many points"
              style={styles.threshold}
            />
            <Text style={styles.cardText}>points</Text>
          </View>
        ) : (
          <Text style={styles.cardText}>Off. You can turn it on any time in Settings.</Text>
        )}
      </View>
      {onboarding.isNotificationsBlocked && (
        <Text style={styles.blocked} accessibilityLiveRegion="polite">
          {NOTIFICATIONS_OFF_LINE}
        </Text>
      )}

      <View style={onboardingStyles.noteTop}>
        <InfoNote text="The alert is a notification on this phone only. Each exam you schedule also gets its own reminder." />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  balance: { marginTop: 10, fontFamily: font.eyebrow, fontSize: 14, lineHeight: 20, color: color.ink },
  head: { flexDirection: 'row', alignItems: 'baseline' },
  toggle: { marginLeft: 'auto', minHeight: 44, justifyContent: 'center' },
  toggleLabel: { fontFamily: font.eyebrow, fontSize: 12.5, color: color.primary },
  card: { padding: 14 },
  thresholdRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  blocked: { marginTop: 10, fontFamily: font.uiRegular, fontSize: 13, lineHeight: 18, color: color.inkMuted },
  cardText: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
  threshold: {
    width: 64,
    height: 44,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    backgroundColor: color.surface,
    textAlign: 'center',
    fontFamily: font.monoStrong,
    fontSize: 15,
    color: color.ink,
  },
});
