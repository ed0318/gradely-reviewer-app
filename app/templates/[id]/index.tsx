import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Note } from '@/components/Note';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { TemplateDisclaimer } from '@/features/templates/components/TemplateDisclaimer';
import { TemplatePreviewRow } from '@/features/templates/components/TemplatePreviewRow';
import { findTemplate } from '@/features/templates/templateCatalog';
import { describeTemplateCount } from '@/features/templates/templateWords';
import type { TemplateItem } from '@/features/templates/templateTypes';
import { color, font, space } from '@/theme/theme';

const keyOfItem = (item: TemplateItem) => item.id;

/** A template to read, not to change: every question with its choices and the right answer marked. "Import this template" goes on to the checklist. */
export default function TemplatePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const template = useMemo(() => findTemplate(id), [id]);
  const renderItem = useCallback(({ item, index }: { item: TemplateItem; index: number }) => <TemplatePreviewRow item={item} number={index + 1} />, []);

  if (!template) {
    return (
      <Screen>
        <PushedScreenHeader backLabel="Back" eyebrow="TEMPLATE" title="Preview" />
        <EmptyState icon="resources" title="Template not found" subtitle="It may have been removed in an update." />
      </Screen>
    );
  }
  const header = (
    <View style={styles.header}>
      <Text style={styles.title}>{template.title}</Text>
      <Note tone="neutral" icon="eye" text={`${describeTemplateCount(template.items.length)}. This is a preview: you can read it here, and import it to make it your own.`} />
      <TemplateDisclaimer />
    </View>
  );
  return (
    <Screen>
      <PushedScreenHeader backLabel="Back" eyebrow="TEMPLATE" title="Preview" />
      <FlashList data={template.items} renderItem={renderItem} keyExtractor={keyOfItem} ListHeaderComponent={header} showsVerticalScrollIndicator={false} />
      <View style={styles.footer}>
        <Button label="Import this template" onPress={() => router.push({ pathname: '/templates/[id]/import', params: { id: template.id } })} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.gutter, paddingBottom: 8, gap: 12 },
  title: { fontFamily: font.rowTitle, fontSize: 16, color: color.ink },
  footer: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom, borderTopWidth: 1, borderTopColor: color.line },
});
