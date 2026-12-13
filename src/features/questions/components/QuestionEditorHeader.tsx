import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AnchoredMenu, useMenuAnchor } from '@/components/AnchoredMenu';
import { BarAction } from '@/components/BackBar';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { MenuRow } from '@/features/topics/components/MenuRow';
import type { SaveStatus } from '@/state/useDebouncedSave';
import { color } from '@/theme/theme';
import { SaveIndicator } from './SaveIndicator';

type Props = { title: string; saveStatus: SaveStatus; onDelete: () => void };

/**
 * Back to the topic, EDIT QUESTION over its number, "Saved", and a ⋮ menu holding Delete question.
 * Delete sits in the menu, not at the end of the form, so a thumb that scrolled down for Done never lands on it.
 */
export function QuestionEditorHeader({ title, saveStatus, onDelete }: Props) {
  const { ref, anchor, open, close } = useMenuAnchor();
  const deleteAndClose = () => {
    close();
    onDelete();
  };
  return (
    <>
      <PushedScreenHeader
        backLabel="Topic"
        eyebrow="EDIT QUESTION"
        title={title}
        trailing={
          <View style={styles.trailing}>
            <SaveIndicator status={saveStatus} />
            <View ref={ref} collapsable={false}>
              <BarAction icon="moreVertical" accessibilityLabel="More options" onPress={open} />
            </View>
          </View>
        }
      />
      <AnchoredMenu anchor={anchor} title={title.toUpperCase()} onClose={close}>
        <MenuRow role="menuitem" icon="delete" iconColor={color.rust} label="Delete question" labelColor={color.rust} onPress={deleteAndClose} />
      </AnchoredMenu>
    </>
  );
}

const styles = StyleSheet.create({
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
