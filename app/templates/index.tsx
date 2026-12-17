import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { NewTopicDialog } from '@/features/topics/components/NewTopicDialog';
import { TemplateListBody } from '@/features/templates/components/TemplateListBody';
import { useTemplateList } from '@/features/templates/hooks/useTemplateList';
import { space } from '@/theme/theme';

/**
 * The templates for the person's level. `?mode=import` (from New topic) opens a template's checklist; `?mode=view` (from
 * Settings › From Gradely › Templates) opens a read-only preview first.
 */
export default function TemplatesScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isViewing = mode === 'view';
  const list = useTemplateList();
  const [isWriting, setIsWriting] = useState(false);

  const open = (templateId: string) => router.push({ pathname: isViewing ? '/templates/[id]' : '/templates/[id]/import', params: { id: templateId } });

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
  content: { paddingHorizontal: space.gutter, paddingBottom: 32, flexGrow: 1 },
});
