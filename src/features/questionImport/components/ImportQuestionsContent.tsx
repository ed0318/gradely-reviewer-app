import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { EmptyState } from '@/components/EmptyState';
import { InfoNote } from '@/components/InfoNote';
import { Screen } from '@/components/Screen';
import { color, font, space } from '@/theme/theme';
import { useQuestionImport } from '../hooks/useQuestionImport';
import { useRevealOnRead } from '../hooks/useRevealOnRead';
import { ChooseFileCard } from './ChooseFileCard';
import { ImportPreview } from './ImportPreview';
import { PasteRowsField } from './PasteRowsField';
import { SheetGuide } from './SheetGuide';
import { TemplateCard } from './TemplateCard';

/** The import screen for a topic that exists: choose a file or paste rows, check the preview, import. */
export function ImportQuestionsContent({ topicId, topicTitle }: { topicId: string; topicTitle: string }) {
  const { scrollRef, reads, showResult, reveal } = useRevealOnRead();
  const questionImport = useQuestionImport(topicId, topicTitle, showResult);
  const { parsed, notice, isReading, isSaving } = questionImport;
  const title = topicTitle.trim();

  if (questionImport.isTopicGone) {
    return (
      <Screen>
        <BackBar label="Topic" />
        <EmptyState icon="topics" title="Topic not found" subtitle="It may have been deleted." />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackBar label={title || 'Topic'} />
      <View style={styles.header}>
        <Text style={styles.eyebrow}>INTO {(title || 'THIS TOPIC').toUpperCase()}</Text>
        <Text style={styles.title} accessibilityRole="header">
          Import questions
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <ChooseFileCard isBusy={isReading} isDisabled={isReading || isSaving} onPress={questionImport.chooseFile} />
        <TemplateCard onPress={questionImport.downloadTemplate} />
        <SheetGuide />
        <PasteRowsField value={questionImport.pasted} onChangeText={questionImport.setPasted} onReadPasted={questionImport.readPasted} />

        {notice && (
          <View key={`notice-${reads}`} onLayout={reveal} style={styles.result}>
            <InfoNote tone="danger" icon="error" text={notice} />
          </View>
        )}

        {parsed && (
          <View key={`preview-${reads}`} onLayout={reveal} style={styles.result}>
            <ImportPreview
              parsed={parsed}
              source={questionImport.source}
              landingCount={questionImport.landingCount}
              skippedCount={questionImport.skippedCount}
              newCount={questionImport.newCount}
              roomLeft={questionImport.roomLeft}
              isSaving={isSaving}
              onImport={questionImport.commit}
            />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 18 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
  title: { fontFamily: font.title, fontSize: 30, letterSpacing: -0.6, color: color.ink, marginTop: 6 },
  content: { paddingHorizontal: space.gutter, paddingBottom: 48 },
  result: { marginTop: space.section },
});
