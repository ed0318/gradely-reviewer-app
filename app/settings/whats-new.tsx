import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { InfoNote } from '@/components/InfoNote';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { INSTALLED_APP_VERSION } from '@/features/account/hooks/useRequiredUpdate';
import { ReleaseCard } from '@/features/whatsNew/components/ReleaseCard';
import { RELEASES } from '@/features/whatsNew/releases';
import { space } from '@/theme/theme';

/** Settings → App → What's new: every version, newest first. Bundled in the app, so there is nothing to load. */
export default function WhatsNewScreen() {
  return (
    <Screen>
      <PushedScreenHeader backLabel="Settings" eyebrow={`GRADELY REVIEWER · v${INSTALLED_APP_VERSION}`} title="What's new" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {RELEASES.length === 0 && <InfoNote text="Updates to the Reviewer will be listed here." />}
        {RELEASES.map((release) => (
          <ReleaseCard key={release.version} release={release} />
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 32, gap: 12 },
});
