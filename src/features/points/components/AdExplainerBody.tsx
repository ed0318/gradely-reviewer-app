import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { InfoNote } from '@/components/InfoNote';
import { color, font } from '@/theme/theme';
import { describePoints } from '../pointWords';

type Props = {
  unitsPerAd: number;
  adsPerWindow: number;
  windowHours: number;
  isOffline: boolean;
  onWatch: () => void;
  onNotNow: () => void;
};

/** The first-time "earn points by watching ads" explainer: what you get, what counts, the round, and why ad points stay with you. */
export function AdExplainerBody({ unitsPerAd, adsPerWindow, windowHours, isOffline, onWatch, onNotNow }: Props) {
  const steps = [
    `Watch an ad. It takes about 30 seconds and may play sound. Each finished ad is +${describePoints(unitsPerAd)}.`,
    'Close it early and you get no point.',
    `You can watch ${adsPerWindow} ads a round. A new round starts every ${windowHours} hours.`,
    'Points from ads stay with you. They cannot be sent to anyone.',
  ];
  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        Earn points by watching ads
      </Text>
      <View style={styles.steps}>
        {steps.map((step) => (
          <View key={step} style={styles.step}>
            <Icon name="check" size={18} color={color.ok} />
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.rules}>Ads only play when you tap Watch an ad.</Text>
      <Text style={styles.privacy}>
        Google shows the ad. To show and count it, Google gets your phone's IP address and basic phone details. It never gets your topics, questions or account. The ads are not based on your interests.
      </Text>
      {isOffline && <InfoNote icon="wifi" text="Ads need the internet. You are offline." />}
      <View style={styles.buttons}>
        <Button label="Watch an ad" onPress={onWatch} />
        <Button label="Not now" variant="quiet" onPress={onNotNow} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 22 },
  title: { fontFamily: font.title, fontSize: 24, lineHeight: 29, color: color.ink },
  steps: { gap: 10 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stepText: { flex: 1, fontFamily: font.uiRegular, fontSize: 14, lineHeight: 21, color: color.ink },
  rules: { fontFamily: font.rowTitle, fontSize: 13.5, color: color.ink },
  privacy: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 19, color: color.inkMuted },
  buttons: { gap: 4 },
});
