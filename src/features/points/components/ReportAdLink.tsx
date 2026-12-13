import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FormMessage } from '@/components/FormMessage';
import { color, font } from '@/theme/theme';
import { useReportAd } from '../ads/hooks/useReportAd';
import { REPORT_AD_NO_MAIL_NOTE } from '../ads/openReportAd';

/**
 * "Report this ad" (Apple wants a way to report an ad from inside the app): an email draft to support, dated now in
 * Manila. Offered under the note once an ad has been on screen. Says so when the phone has no mail app.
 */
export function ReportAdLink() {
  const { hasNoMailApp, report } = useReportAd();
  return (
    <View>
      <Pressable onPress={() => void report()} accessibilityRole="link" accessibilityLabel="Report this ad by email" hitSlop={6} style={styles.link}>
        <Text style={styles.label}>Report this ad</Text>
      </Pressable>
      {hasNoMailApp && <FormMessage text={REPORT_AD_NO_MAIL_NOTE} />}
    </View>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  label: { fontFamily: font.rowTitle, fontSize: 13.5, color: color.primary, textDecorationLine: 'underline' },
});
