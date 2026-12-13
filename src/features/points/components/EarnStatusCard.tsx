import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { AdStatus } from '@/api/pointAds';
import { Card } from '@/components/Card';
import { ProgressBar } from '@/components/ProgressBar';
import { color, font } from '@/theme/theme';
import { describeAdsLeft, describeAdsLeftShare, describeNextAd, describeReward, describeStatusCardLabel } from '../earnView';

/** The ad window at a glance: the reward, how many ads are left (in words and in a bar), and when the next ad frees up. */
export function EarnStatusCard({ status }: { status: AdStatus }) {
  const left = describeAdsLeft(status.adsLeft, status.adsPerWindow);
  // Hidden at "10 of 10": nothing is waiting.
  const next = status.adsLeft < status.adsPerWindow ? describeNextAd(status.nextSlotAt, status.adsLeft === 0) : '';
  return (
    <Card>
      <View style={styles.body} accessible accessibilityLabel={describeStatusCardLabel(status)}>
        <Text style={styles.reward}>{describeReward(status.unitsPerAd)}</Text>
        <Text style={styles.left}>{left}</Text>
        <View style={styles.bar}>
          <ProgressBar progress={describeAdsLeftShare(status.adsLeft, status.adsPerWindow)} />
        </View>
        {next !== '' && <Text style={styles.next}>{next}</Text>}
      </View>
    </Card>
  );
}

/** The same card's shape while the status is still being read. */
export function EarnStatusCardSkeleton() {
  return (
    <Card>
      <View style={styles.body} accessibilityLabel="Loading ad status">
        <View style={[styles.block, { width: '60%', height: 18 }]} />
        <View style={[styles.block, { width: '75%', height: 16 }]} />
        <View style={[styles.block, { width: '100%', height: 5 }]} />
        <View style={[styles.block, { width: '40%', height: 14 }]} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 8 },
  reward: { fontFamily: font.title, fontSize: 20, color: color.ink },
  left: { fontFamily: font.uiRegular, fontSize: 14, color: color.ink },
  bar: { flexDirection: 'row', alignItems: 'center' },
  next: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
  block: { borderRadius: 6, backgroundColor: color.paper },
});
