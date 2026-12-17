import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Eyebrow } from '@/components/Eyebrow';
import { FormMessage } from '@/components/FormMessage';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { TemplateChecklistRow } from '@/features/templates/components/TemplateChecklistRow';
import { useTemplateChecklist } from '@/features/templates/hooks/useTemplateChecklist';
import { describeImportButton } from '@/features/templates/templateWords';
import type { TemplateItem } from '@/features/templates/templateTypes';
import { color, font, space } from '@/theme/theme';

const keyOfItem = (item: TemplateItem) => item.id;

/** A template's questions as a checklist, all ticked: pick the ones to import, then Import. */
export default function TemplateChecklistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const checklist = useTemplateChecklist(id);
  const { template, tickedIds, alreadyInIds, toggle } = checklist;

  const renderItem = useCallback(
    ({ item, index }: { item: TemplateItem; index: number }) => (
      <TemplateChecklistRow id={item.id} number={index + 1} text={item.question} isTicked={tickedIds.has(item.id)} isAlreadyIn={alreadyInIds.has(item.id)} onToggle={toggle} />
    ),
    [tickedIds, alreadyInIds, toggle],
  );

  if (!template) {
    return (
      <Screen>
        <PushedScreenHeader backLabel="Back" eyebrow="NEW TOPIC" title="Choose questions" />
        <EmptyState icon="resources" title="Template not found" subtitle="It may have been removed in an update." />
      </Screen>
    );
  }
  const newCount = template.items.length - alreadyInIds.size;
  const header = (
    <View style={styles.header}>
      <Text style={styles.topic}>{template.title}</Text>
      <Eyebrow
        label={`${checklist.tickedCount} OF ${newCount} SELECTED`}
        trailing={
          newCount > 0 ? (
            <Pressable onPress={checklist.toggleAll} style={styles.toggleTarget} accessibilityRole="button" accessibilityLabel={checklist.isAllTicked ? 'Clear all' : 'Select all'}>
              <Text style={styles.toggle}>{checklist.isAllTicked ? 'Clear' : 'Select all'}</Text>
            </Pressable>
          ) : undefined
        }
      />
    </View>
  );
  return (
    <Screen>
      <PushedScreenHeader backLabel="Back" eyebrow="NEW TOPIC" title="Choose questions" />
      <FlashList data={template.items} renderItem={renderItem} keyExtractor={keyOfItem} extraData={tickedIds} ListHeaderComponent={header} />
      <View style={styles.footer}>
        <FormMessage text={checklist.errorMessage} />
        <Button
          label={describeImportButton(checklist.tickedCount, alreadyInIds.size > 0)}
          isBusy={checklist.isImporting}
          isDisabled={!checklist.isReady || checklist.tickedCount === 0}
          onPress={checklist.importTicked}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.gutter, paddingTop: 4, paddingBottom: 4, gap: 12 },
  topic: { fontFamily: font.rowTitle, fontSize: 16, color: color.ink },
  // 44 pt tall and wide to touch; the negative margin keeps the eyebrow row as tall as before.
  toggleTarget: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end', marginVertical: -14 },
  toggle: { fontFamily: font.eyebrow, fontSize: 13, color: color.primary },
  footer: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom, borderTopWidth: 1, borderTopColor: color.line, gap: 8 },
});
