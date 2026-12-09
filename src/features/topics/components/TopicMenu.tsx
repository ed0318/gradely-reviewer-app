import React from 'react';
import { AnchoredMenu, type MenuAnchor } from '@/components/AnchoredMenu';
import { Divider } from '@/components/Divider';
import { EXPORT_MENU } from '@/features/questionImport/exportMessages';
import { IMPORT_MENU } from '@/features/questionImport/importMessages';
import { color } from '@/theme/theme';
import { MenuRow } from './MenuRow';

type Props = {
  /** Null keeps the menu closed. */
  anchor: MenuAnchor | null;
  topicTitle: string;
  /** Export has nothing to make in an empty topic, so its row is left out. */
  canExport: boolean;
  onClose: () => void;
  onRename: () => void;
  onImport: () => void;
  onExport: () => void;
  onDelete: () => void;
};

/**
 * The ⋮ menu, dropped down from the ⋮ like gradely-app's class menu: Rename topic, Import questions
 * from Excel, Export questions to Excel (with questions only), Delete topic. A tap closes the menu, then acts.
 */
export function TopicMenu({ anchor, topicTitle, canExport, onClose, onRename, onImport, onExport, onDelete }: Props) {
  const then = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <AnchoredMenu anchor={anchor} title={topicTitle.toUpperCase()} onClose={onClose}>
      <MenuRow role="menuitem" icon="edit" iconColor={color.ink} label="Rename topic" onPress={then(onRename)} />
      <Divider inset={0} />
      <MenuRow role="menuitem" icon="uploadFile" iconColor={color.ink} label={IMPORT_MENU.label} hint={IMPORT_MENU.hint} onPress={then(onImport)} />
      <Divider inset={0} />
      {canExport && (
        <>
          <MenuRow role="menuitem" icon="download" iconColor={color.ink} label={EXPORT_MENU.label} hint={EXPORT_MENU.hint} onPress={then(onExport)} />
          <Divider inset={0} />
        </>
      )}
      <MenuRow role="menuitem" icon="delete" iconColor={color.rust} label="Delete topic" labelColor={color.rust} onPress={then(onDelete)} />
    </AnchoredMenu>
  );
}
