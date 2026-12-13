import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { INSTALLED_APP_VERSION } from '@/features/account/hooks/useRequiredUpdate';
import { HelpContactCard } from '@/features/help/HelpContactCard';
import { HelpTopicList } from '@/features/help/HelpTopicList';
import { HELP_TOPICS } from '@/features/help/helpTopics';
import { color, font, space } from '@/theme/theme';

/** Settings → Help and feedback → Fix a problem. Bundled text: it opens with no signal. */
export default function HelpScreen() {
  return (
    <Screen>
      <PushedScreenHeader backLabel="Settings" eyebrow={`GRADELY REVIEWER · v${INSTALLED_APP_VERSION}`} title="Fix a problem" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>Tap a problem to see what to try. These tips work without internet.</Text>
        <HelpTopicList topics={HELP_TOPICS} />
        <HelpContactCard />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
  intro: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 20, color: color.inkMuted, marginBottom: 18 },
});
