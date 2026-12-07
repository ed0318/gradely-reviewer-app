import React from 'react';
import { AnchoredMenu, type MenuAnchor } from '@/components/AnchoredMenu';
import { Divider } from '@/components/Divider';
import { color } from '@/theme/theme';
import { MenuRow } from './MenuRow';

type Props = {
  /** Null keeps the menu closed. */
  anchor: MenuAnchor | null;
  topicTitle: string;
  onClose: () => void;
  onRename: () => void;
  onDelete: () => void;
};

/** The ⋮ menu, dropped down from the ⋮ like gradely-app's class menu: Rename topic, Delete topic. */
export function TopicMenu({ anchor, topicTitle, onClose, onRename, onDelete }: Props) {
  const then = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <AnchoredMenu anchor={anchor} title={topicTitle.toUpperCase()} onClose={onClose}>
      <MenuRow role="menuitem" icon="edit" iconColor={color.ink} label="Rename topic" onPress={then(onRename)} />
      <Divider inset={0} />
      <MenuRow role="menuitem" icon="delete" iconColor={color.rust} label="Delete topic" labelColor={color.rust} onPress={then(onDelete)} />
    </AnchoredMenu>
  );
}
