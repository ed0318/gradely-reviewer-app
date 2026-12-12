import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { TourTarget } from '@/features/tour/TourTarget';
import { color, font } from '@/theme/theme';
import { isEarnPointsOn } from '../earnPointsSwitch';
import { describeBuyRow, describeEarnRow, describeSendRow } from '../hubView';
import { PointsActionRow } from './PointsActionRow';
import type { AdStatus } from '@/api/pointAds';

type Props = {
  adStatus: AdStatus | null;
  isOffline: boolean;
  sendableUnits: number | null;
  cheapestPrice: string | null;
  onEarn: () => void;
  onBuy: () => void;
  onSend: () => void;
};

/** Earn, Buy and Send as rows, and the one line that says what points pay for. */
export function PointsActionList({ adStatus, isOffline, sendableUnits, cheapestPrice, onEarn, onBuy, onSend }: Props) {
  const earn = isEarnPointsOn ? describeEarnRow(adStatus, isOffline) : null;
  const buySubtitle = describeBuyRow(cheapestPrice);
  const sendSubtitle = describeSendRow(sendableUnits);
  const hasNothingToSend = sendableUnits !== null && sendableUnits < 4;
  return (
    <View style={styles.root}>
      <Card>
        {earn && (
          <>
            <PointsActionRow icon="play" title="Earn points" subtitle={earn.subtitle} detail={earn.detail} accessibilityLabel={earn.accessibilityLabel} onPress={onEarn} />
            <Divider />
          </>
        )}
        <TourTarget id="points.buy">
          <PointsActionRow icon="points" title="Buy points" subtitle={buySubtitle} accessibilityLabel={buySubtitle ? `Buy points. ${buySubtitle}` : 'Buy points'} onPress={onBuy} />
        </TourTarget>
        <Divider />
        <TourTarget id="points.send">
          <PointsActionRow
            icon="sendOut"
            title="Send points"
            subtitle={sendSubtitle}
            accessibilityLabel={hasNothingToSend ? 'Send points. You have no points to send. Buy points to send.' : `Send points. ${sendSubtitle}`}
            onPress={onSend}
          />
        </TourTarget>
      </Card>
      <Text style={styles.footnote}>Points pay for exams. 1 item = 0.25 points.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  footnote: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.inkMuted },
});
