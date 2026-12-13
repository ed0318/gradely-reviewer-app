import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { InfoNote } from '@/components/InfoNote';
import { describeSpokenUserId } from '@/lib/publicId';
import { color, font, space } from '@/theme/theme';
import { describePoints } from '../../pointWords';
import { describeSendRefundWarning } from '../../refundWords';
import { describeConfirmProblem, describeConfirmTitle, describeSpokenName, describeUserIdLine } from '../sendWords';
import { useFocusHeadingOnMount } from '../useFocusHeadingOnMount';
import { canChange, canSend, type SendState } from '../sendPointsState';

type Props = { state: SendState; onSend: () => void; onChange: () => void };

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowValue}>{children}</View>
    </View>
  );
}

/**
 * Step 2: the details as the server read them, the warning, and Send. After an
 * unclear answer Change is hidden (it would drop the key), and Try again sends
 * with the same key. While the send runs the buttons stay on screen: the primary
 * busy ("Sending…") and Change disabled, so the footer never jumps. (`canSend` and
 * `canChange` say what a tap may do, and are false on the `sending` step.)
 */
export function SendConfirmStep({ state, onSend, onChange }: Props) {
  const headingRef = useFocusHeadingOnMount();
  const { preview, confirmProblem } = state;
  if (!preview) return null;
  const isSending = state.step === 'sending';
  const name = preview.recipient.displayName;
  const { publicId } = preview.recipient;
  const spokenName = describeSpokenName(name, publicId);
  const title = describeConfirmTitle(preview.points, name);
  const spokenTitle = describeConfirmTitle(preview.points, spokenName);
  const problem = confirmProblem ? describeConfirmProblem(confirmProblem) : null;
  const isRetry = confirmProblem === 'unclear' || confirmProblem === 'server';
  const sendLabel = isRetry ? 'Try again' : `Send ${preview.points.toLocaleString('en-US')} ${preview.points === 1 ? 'point' : 'points'}`;
  const sendSpoken = isRetry ? `Try again. ${spokenTitle.replace(/\?$/, '')}` : `${sendLabel} to ${spokenName}`;
  const hasHistoryLink = isRetry;

  return (
    <View style={styles.flex}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text ref={headingRef} style={styles.title} accessibilityRole="header" accessibilityLabel={spokenTitle}>
          {title}
        </Text>
        <Card style={styles.card}>
          <SummaryRow label="To">
            <Text style={styles.value}>{name}</Text>
            {publicId && (
              <Text style={styles.idLine} accessibilityLabel={describeSpokenUserId(publicId)}>
                {describeUserIdLine(publicId)}
              </Text>
            )}
          </SummaryRow>
          <SummaryRow label="Amount">
            <Text style={styles.value}>{describePoints(preview.units)}</Text>
          </SummaryRow>
          <SummaryRow label="After">
            <Text style={styles.value}>You will have {describePoints(preview.balanceAfterUnits)} left.</Text>
          </SummaryRow>
        </Card>
        {problem && <InfoNote icon={problem.icon} tone={problem.tone} text={problem.text} />}
        <InfoNote icon="info" text={describeSendRefundWarning(name)} />
      </ScrollView>
      <View style={styles.footer}>
        {(isSending || canSend(state)) && <Button label={isSending ? 'Sending…' : sendLabel} accessibilityLabel={isSending ? 'Sending' : sendSpoken} onPress={onSend} isBusy={isSending} style={styles.button} />}
        {hasHistoryLink && <Button label="Check history" variant="quiet" onPress={() => router.push('/points/history')} />}
        {(isSending || canChange(state)) && <Button label="Change" variant="quiet" onPress={onChange} isDisabled={isSending} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 16, gap: 16 },
  title: { fontFamily: font.heading, fontSize: 22, lineHeight: 28, color: color.ink },
  card: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: color.rule },
  rowLabel: { width: 64, fontFamily: font.eyebrow, fontSize: 12, color: color.inkMuted, paddingTop: 2 },
  rowValue: { flex: 1, gap: 2 },
  value: { fontFamily: font.rowTitle, fontSize: 15, color: color.ink },
  idLine: { fontFamily: font.mono, fontSize: 13, color: color.inkMuted },
  footer: { gap: 4, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
  button: { minHeight: 52 },
});
