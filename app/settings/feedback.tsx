import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon } from '@/components/Icon';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { FeedbackFooter } from '@/features/feedback/components/FeedbackFooter';
import { FeedbackMessageField } from '@/features/feedback/components/FeedbackMessageField';
import { FeedbackOfflineNote } from '@/features/feedback/components/FeedbackOfflineNote';
import { FeedbackScreenshotField } from '@/features/feedback/components/FeedbackScreenshotField';
import { FeedbackSent } from '@/features/feedback/components/FeedbackSent';
import { FEEDBACK_KINDS, type FeedbackKind } from '@/features/feedback/feedbackText';
import { useFeedbackForm } from '@/features/feedback/hooks/useFeedbackForm';
import { useSignedInSession } from '@/state/AccountProvider';
import { color, font, space } from '@/theme/theme';

/**
 * Settings → Help and feedback → Send feedback, ported from gradely-app. It goes to the reviewer API, which mails
 * support with the student as Reply-To. Sending needs the internet: offline, the text stays and the mail app is offered.
 */
export default function FeedbackScreen() {
  const router = useRouter();
  const { profile } = useSignedInSession();
  const form = useFeedbackForm();

  if (form.reference) {
    return (
      <Screen>
        <FeedbackSent email={profile.email} reference={form.reference} onDone={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <PushedScreenHeader backLabel="Settings" eyebrow="HELP AND FEEDBACK" title="Send feedback" />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.intro}>Tell us what would make the Reviewer better, or what went wrong.</Text>
          {form.isOffline && <FeedbackOfflineNote />}
          <Text style={styles.label}>WHAT IS IT ABOUT?</Text>
          <Segmented options={FEEDBACK_KINDS.map(({ key, label }) => ({ key, label }))} value={form.kind} onChange={(key) => form.setKind(key as FeedbackKind)} wrapAtLargeText />
          <FeedbackMessageField kind={form.kind} message={form.message} onChangeMessage={form.setMessage} />
          <FeedbackScreenshotField screenshot={form.screenshot.screenshot} onPick={() => void form.screenshot.pick()} onRemove={form.screenshot.remove} />
          <View style={styles.replyRow}>
            <Icon name="mail" size={15} color={color.inkMuted} />
            <Text style={styles.replyText}>
              We reply to <Text style={styles.replyEmail}>{profile.email}</Text>
            </Text>
          </View>
          <Text style={styles.attachedNote}>Your name, email, User ID, points, city, app version and phone model come with it, so we can help.</Text>
        </ScrollView>
        <FeedbackFooter canSend={form.canSend} isSending={form.isSending} showsMailLink={form.isOffline && form.message.trim().length > 0} onSend={() => void form.send()} onWriteFromMailApp={form.writeFromMailApp} />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 24 },
  intro: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 20, color: color.inkMuted, marginBottom: 18 },
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginBottom: 8 },
  replyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 },
  replyText: { flex: 1, fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  replyEmail: { fontFamily: font.eyebrow, color: color.ink },
  attachedNote: { fontFamily: font.uiRegular, fontSize: 12, lineHeight: 17, color: color.inkMuted, marginTop: 8 },
});
