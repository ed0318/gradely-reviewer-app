import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Divider } from '@/components/Divider';
import { color, font } from '@/theme/theme';
import { describePageStep, type PagingSummary } from '@/lib/paging';
import { PagerButton } from '@/components/PagerButton';

type Props = {
  paging: PagingSummary;
  onPageChange: (pageIndex: number) => void;
};

/** "Prev   1–5 of 23   Next" at the foot of a fold's list. Not drawn when everything fits on one page. */
export function PagerRow({ paging, onPageChange }: Props) {
  if (paging.pageCount <= 1) return null;
  return (
    <>
      <Divider />
      <View style={styles.row}>
        <PagerButton
          label="Prev"
          direction="previous"
          isDisabled={!paging.hasPrevious}
          onPress={() => onPageChange(paging.pageIndex - 1)}
          accessibilityLabel={describePageStep('previous', paging)}
        />
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {paging.rangeText}
        </Text>
        <PagerButton
          label="Next"
          direction="next"
          isDisabled={!paging.hasNext}
          onPress={() => onPageChange(paging.pageIndex + 1)}
          accessibilityLabel={describePageStep('next', paging)}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, paddingHorizontal: 12 },
  status: { flexShrink: 1, textAlign: 'center', fontFamily: font.monoStrong, fontSize: 12.5, color: color.ink },
});
