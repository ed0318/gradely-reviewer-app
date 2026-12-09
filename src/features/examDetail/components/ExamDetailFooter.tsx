import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { color, space } from '@/theme/theme';
import { describeFooter } from '../examDetailText';
import type { FooterAction } from '../examDetailView';
import { PricePill } from './PricePill';

type Props = {
  footer: FooterAction;
  /** A charge is running: the button shows its spinner and waits. */
  isBusy: boolean;
  /** Continue, Start and Start now. */
  onOpenAttempt: (attemptId: string) => void;
  onRetake: () => void;
};

/** The one primary action, in the footer position Results uses: Continue, Start, Start now or Retake (with its price). None while the exam waits for internet. */
export function ExamDetailFooter({ footer, isBusy, onOpenAttempt, onRetake }: Props) {
  const text = describeFooter(footer);
  if (footer.kind === 'none' || text === null) return null;
  const isRetake = footer.kind === 'retake';
  return (
    <View style={styles.root}>
      <Button
        label={text.label}
        accessibilityLabel={text.accessibilityLabel}
        onPress={isRetake ? onRetake : () => onOpenAttempt(footer.attemptId)}
        isBusy={isBusy}
        leading={<Icon name={isRetake ? 'shuffle' : 'play'} size={18} color={color.onPrimary} />}
        trailing={text.price === null ? undefined : <PricePill text={text.price} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: 30 },
});
