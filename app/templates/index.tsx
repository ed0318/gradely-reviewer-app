import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { NewTopicDialog } from '@/features/topics/components/NewTopicDialog';
import { TemplateListBody } from '@/features/templates/components/TemplateListBody';
import { useTemplateSubjects } from '@/features/templates/hooks/useTemplateSubjects';
import { space } from '@/theme/theme';

/**
 * The subjects of the person's level. A subject opens its topics; `?mode=import` (from New topic) carries on to a topic's
 * checklist, and `?mode=view` (from Settings › From Gradely › Templates) to a read-only preview first.
 */
export default function TemplatesScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isViewing = mode === 'view';
  const list = useTemplateSubjects();
  const [isWriting, setIsWriting] = useState(false);

  const open = (subjectKey: string) => router.push({ pathname: '/templates/subjects/[subjectKey]', params: { subjectKey, mode: isViewing ? 'view' : 'import' } });

  return (
    <Screen>
      <PushedScreenHeader backLabel="Back" eyebrow={isViewing ? 'FROM GRADELY' : 'NEW TOPIC'} title="Templates" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TemplateListBody list={list} onOpen={open} onWriteOwn={() => setIsWriting(true)} />
      </ScrollView>
      <NewTopicDialog visible={isWriting} onClose={() => setIsWriting(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingTop: 14, paddingBottom: 32, flexGrow: 1 },
});
