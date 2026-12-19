import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { EmptyState } from '@/components/EmptyState';
import { Eyebrow } from '@/components/Eyebrow';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { TemplateDisclaimer } from '@/features/templates/components/TemplateDisclaimer';
import { TemplateTopicRows } from '@/features/templates/components/TemplateTopicRows';
import { useSubjectTopics } from '@/features/templates/hooks/useSubjectTopics';
import { describeTopicsEmptySubtitle, TEMPLATE_WORDS } from '@/features/templates/templateWords';
import { color, font, space } from '@/theme/theme';

/**
 * One subject's topics. `?mode=import` (from New topic) opens a topic's checklist; `?mode=view` (from Settings › From
 * Gradely › Templates) opens a read-only preview first.
 */
export default function TemplateSubjectScreen() {
  const { subjectKey, mode } = useLocalSearchParams<{ subjectKey: string; mode?: string }>();
  const isViewing = mode === 'view';
  const { subject, topics, addedIds } = useSubjectTopics(subjectKey);
  const eyebrow = isViewing ? 'FROM GRADELY' : 'NEW TOPIC';

  if (!subject) {
    return (
      <Screen>
        <PushedScreenHeader backLabel={TEMPLATE_WORDS.topicsBackLabel} eyebrow={eyebrow} title="Templates" />
        <EmptyState icon="resources" title={TEMPLATE_WORDS.topicsUnknownTitle} subtitle={TEMPLATE_WORDS.topicsUnknownSubtitle} />
      </Screen>
    );
  }
  const open = (templateId: string) => router.push({ pathname: isViewing ? '/templates/[id]' : '/templates/[id]/import', params: { id: templateId } });
  return (
    <Screen>
      <PushedScreenHeader backLabel={TEMPLATE_WORDS.topicsBackLabel} eyebrow={eyebrow} title={subject.subject} />
      {topics.length === 0 ? (
        <EmptyState icon="clock" title={TEMPLATE_WORDS.topicsEmptyTitle} subtitle={describeTopicsEmptySubtitle(subject.subject)} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.hint}>{isViewing ? TEMPLATE_WORDS.topicsHintView : TEMPLATE_WORDS.topicsHintImport}</Text>
          <Eyebrow label={TEMPLATE_WORDS.topicsGroup} count={topics.length} />
          <TemplateTopicRows topics={topics} addedIds={addedIds} onOpen={open} />
          <View style={styles.disclaimer}>
            <TemplateDisclaimer />
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The header block leaves 8 below it; 14 more makes the 22 the design asks for.
  content: { paddingHorizontal: space.gutter, paddingTop: 14, paddingBottom: 32, flexGrow: 1 },
  hint: { fontFamily: font.rowSubtitle, fontSize: 13, color: color.inkMuted, marginBottom: space.section },
  disclaimer: { marginTop: 14 },
});
