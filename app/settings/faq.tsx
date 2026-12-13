import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { INSTALLED_APP_VERSION } from '@/features/account/hooks/useRequiredUpdate';
import { buildFaqSections } from '@/features/faq/faqEntries';
import { FaqLegalCard } from '@/features/faq/FaqLegalCard';
import { FaqList } from '@/features/faq/FaqList';
import { isEarnPointsOn } from '@/features/points/earnPointsSwitch';
import { space } from '@/theme/theme';

// Whether Earn is on is fixed for the life of the app, so the sections are built once.
const SECTIONS = buildFaqSections(isEarnPointsOn);

/** Settings → Help and feedback → FAQ, terms and privacy. Static text: it opens with no signal. */
export default function FaqScreen() {
  return (
    <Screen>
      <PushedScreenHeader backLabel="Settings" eyebrow={`GRADELY REVIEWER · v${INSTALLED_APP_VERSION}`} title="FAQ, terms and privacy" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {SECTIONS.map((section) => (
          <FaqList key={section.label} section={section} />
        ))}
        <FaqLegalCard />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
});
