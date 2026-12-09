import React from 'react';
import { AnchoredMenu, type MenuAnchor } from '@/components/AnchoredMenu';
import { MenuRow } from '@/features/topics/components/MenuRow';
import { color } from '@/theme/theme';
import { EXAM_DETAIL } from '../examDetailText';

type Props = {
  /** Null keeps the menu closed. */
  anchor: MenuAnchor | null;
  examName: string;
  onClose: () => void;
  onDelete: () => void;
};

/** The ⋮ menu, dropped from the ⋮ like the topic's: one row, Delete exam, in rust. A tap closes the menu, then acts. */
export function ExamMenu({ anchor, examName, onClose, onDelete }: Props) {
  const deleteAndClose = () => {
    onClose();
    onDelete();
  };
  return (
    <AnchoredMenu anchor={anchor} title={examName.toUpperCase()} onClose={onClose}>
      <MenuRow role="menuitem" icon="delete" iconColor={color.rust} label={EXAM_DETAIL.deleteLabel} labelColor={color.rust} hint={EXAM_DETAIL.deleteHint} onPress={deleteAndClose} />
    </AnchoredMenu>
  );
}
