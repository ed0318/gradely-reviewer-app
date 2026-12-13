import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color, font, space } from '@/theme/theme';
import { formatPoints, pointWord, UNITS_PER_POINT } from '@/lib/pointUnits';
import { describeSpokenUserId } from '@/lib/publicId';
import { describeDoneTitle, describeSpokenName, describeUserIdLine } from '../sendWords';
import { useFocusHeadingOnMount } from '../useFocusHeadingOnMount';
import type { SendState } from '../sendPointsState';

/** Step 3: it was sent, to whom, and what is left. Done goes back to the Points screen (never a second copy of it); back never returns to confirm. */
export function SendDoneStep({ state }: { state: SendState }) {
  const headingRef = useFocusHeadingOnMount();
  const { sent } = state;
  if (!sent) return null;
  const { displayName, publicId } = sent.recipient;
  return (
    <View style={styles.flex}>
      <View style={styles.centre}>
        <View style={styles.circle} accessibilityElementsHidden importantForAccessibility="no">
          <Icon name="check" size={34} color={color.onPrimary} />
        </View>
        <Text ref={headingRef} style={styles.title} accessibilityRole="header" accessibilityLabel={describeDoneTitle(sent.points, describeSpokenName(displayName, publicId))}>
          {describeDoneTitle(sent.points, displayName)}
        </Text>
        {publicId && (
          <Text style={styles.idLine} accessibilityLabel={describeSpokenUserId(publicId)}>
            {describeUserIdLine(publicId)}
          </Text>
        )}
        <Text style={styles.balance} accessibilityLiveRegion="polite">
          You have <Text style={styles.balanceAmount}>{formatPoints(sent.balanceUnits)}</Text> {pointWord(Math.abs(sent.balanceUnits) / UNITS_PER_POINT)} left.
        </Text>
      </View>
      <View style={styles.footer}>
        <Button label="Done" onPress={() => router.dismissTo('/points')} style={styles.button} />
        <Button label="See history" variant="quiet" onPress={() => router.push('/points/history')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: space.gutter },
  circle: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: color.ok },
  title: { fontFamily: font.heading, fontSize: 24, lineHeight: 30, color: color.ink, textAlign: 'center' },
  idLine: { fontFamily: font.mono, fontSize: 14, color: color.inkMuted, textAlign: 'center' },
  balance: { fontFamily: font.uiRegular, fontSize: 15, color: color.inkMuted, textAlign: 'center' },
  balanceAmount: { fontFamily: font.monoStrong, color: color.ink },
  footer: { gap: 4, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
  button: { minHeight: 52 },
});
