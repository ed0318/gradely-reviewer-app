import React from 'react';
import { View } from 'react-native';
import { useMenuAnchor } from '@/components/AnchoredMenu';
import { BarAction } from '@/components/BackBar';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { EXAM_DETAIL } from '../examDetailText';
import { ExamMenu } from './ExamMenu';

/** Back, EXAM over the exam's name, and the ⋮ with its menu. The ⋮ waits while a retake charge runs, so the exam cannot be deleted under it. */
export function ExamDetailHeader({ name, isDeleteDisabled, onDelete }: { name: string; isDeleteDisabled: boolean; onDelete: () => void }) {
  const { ref, anchor, open, close } = useMenuAnchor();
  return (
    <>
      <PushedScreenHeader
        backLabel={EXAM_DETAIL.back}
        eyebrow={EXAM_DETAIL.eyebrow}
        title={name}
        // The wrapper holds the anchor ref, so the menu can measure where to drop from.
        trailing={
          <View ref={ref} collapsable={false}>
            <BarAction icon="moreVertical" accessibilityLabel={EXAM_DETAIL.menuLabel} isDisabled={isDeleteDisabled} onPress={open} />
          </View>
        }
      />
      <ExamMenu anchor={anchor} examName={name} onClose={close} onDelete={onDelete} />
    </>
  );
}
