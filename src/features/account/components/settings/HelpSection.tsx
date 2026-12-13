import React from 'react';
import { useRouter } from 'expo-router';
import { GUIDE_PARTS, GUIDE_STEP_COUNT } from '@/features/guide/guideParts';
import { SettingsSection } from './SettingsSection';

/** gradely-app's Help and feedback group: the guide and the FAQ first, so an answer is found before a message is written. */
export function HelpSection() {
  const router = useRouter();
  return (
    <SettingsSection
      icon="chat"
      title="Help and feedback"
      summary="Guide, FAQ, fixes, feedback"
      rows={[
        { icon: 'guide', label: 'How to use the Reviewer', hint: `${GUIDE_STEP_COUNT} steps in ${GUIDE_PARTS.length} parts`, onPress: () => router.push('/settings/guide') },
        { icon: 'faq', label: 'FAQ, terms and privacy', hint: 'Answers, terms and privacy policy', onPress: () => router.push('/settings/faq') },
        { icon: 'warning', label: 'Fix a problem', hint: 'Log in, backups, points, updates', onPress: () => router.push('/settings/help') },
        { icon: 'chat', label: 'Send feedback', hint: 'An idea, a problem or a question', onPress: () => router.push('/settings/feedback') },
      ]}
    />
  );
}
