import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { AdBonus } from '@/api/pointAds';
import { Card } from '@/components/Card';
import { Eyebrow } from '@/components/Eyebrow';
import { ProgressBar } from '@/components/ProgressBar';
import { color, font } from '@/theme/theme';
import { describeBonusBlockLabel, describeBonusExpiry, describeBonusOffer, describeBonusProgress } from '../earnView';

/**
 * The ad bonus at a glance: "37 of 100 in the last 5 days", the offer and the honest note that the count can go down.
 * Every number is the server's. Read as one block. The same progress is also pinned above the Watch button
 * (`EarnFooter`), because the bonus must show before every ad.
 */
export function EarnBonusProgress({ bonus }: { bonus: AdBonus }) {
  const share = bonus.adsRequired > 0 ? bonus.adsCounted / bonus.adsRequired : 0;
  return (
    <Card>
      <View style={styles.body} accessible accessibilityLabel={describeBonusBlockLabel(bonus)}>
        <Eyebrow label="BONUS" />
        <Text style={styles.progress}>{describeBonusProgress(bonus)}</Text>
        <View style={styles.bar}>
          <ProgressBar progress={share} />
        </View>
        <Text style={styles.offer}>{describeBonusOffer(bonus)}</Text>
        <Text style={styles.expiry}>{describeBonusExpiry(bonus)}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 8 },
  progress: { fontFamily: font.title, fontSize: 18, color: color.ink },
  bar: { flexDirection: 'row', alignItems: 'center' },
  offer: { fontFamily: font.uiRegular, fontSize: 14, color: color.ink },
  expiry: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
