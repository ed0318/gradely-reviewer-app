import React, { useCallback } from 'react';
import { Modal } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { TopicListItem } from '@/db/records';
import { useTopicsSearchList } from '@/features/topics/hooks/useTopicsSearchList';
import { TopicChoiceRow } from './TopicChoiceRow';
import { TopicPickerContent } from './TopicPickerContent';

/** "Change": every topic on the phone, searched by name as gradely-app's pickers are. Android's back closes it. */
export function TopicPickerModal({ visible, onChoose, onClose }: { visible: boolean; onChoose: (topicId: string) => void; onClose: () => void }) {
  const topics = useTopicsSearchList();
  const handleChoose = useCallback(
    (topicId: string) => {
      onChoose(topicId);
      onClose();
    },
    [onChoose, onClose],
  );
  const renderTopic = useCallback(({ item }: { item: TopicListItem }) => <TopicChoiceRow topic={item} onChoose={handleChoose} />, [handleChoose]);

  return (
    // Translucent bars, so the modal starts at the top of the window and reaches the bottom of it, as AnchoredMenu does;
    // the content then pads for them itself. Its own SafeAreaProvider, because a Modal is a separate window and the
    // insets of the screen under it are not guaranteed to be the ones it sits in.
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <SafeAreaProvider>
        <TopicPickerContent topics={topics} renderTopic={renderTopic} onClose={onClose} />
      </SafeAreaProvider>
    </Modal>
  );
}
