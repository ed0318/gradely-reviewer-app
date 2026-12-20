import React from 'react';
import { AnchoredMenu, type MenuAnchor } from '@/components/AnchoredMenu';
import { Divider } from '@/components/Divider';
import { EXPORT_MENU } from '@/features/questionImport/exportMessages';
import { IMPORT_MENU } from '@/features/questionImport/importMessages';
import { TEMPLATE_IMPORT_WORDS } from '@/features/templates/templateImportWords';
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
  /** Import questions from templates; undefined for level Other, which has none, so the row is left out. */
  onImportTemplates: (() => void) | undefined;
  onImport: () => void;
  onExport: () => void;
  onDelete: () => void;
};

/**
 * The ⋮ menu, dropped down from the ⋮ like gradely-app's class menu: Rename topic, Import questions
 * from templates (not for level Other), Import questions from Excel, Export questions to Excel (with questions only), Delete topic. A tap closes the menu, then acts.
 */
export function TopicMenu({ anchor, topicTitle, canExport, onClose, onRename, onImportTemplates, onImport, onExport, onDelete }: Props) {
  const then = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <AnchoredMenu anchor={anchor} title={topicTitle.toUpperCase()} onClose={onClose}>
      <MenuRow role="menuitem" icon="edit" iconColor={color.ink} label="Rename topic" onPress={then(onRename)} />
      {onImportTemplates && (
        <>
          <Divider inset={0} />
          <MenuRow role="menuitem" icon="resources" iconColor={color.ink} label={TEMPLATE_IMPORT_WORDS.menu.label} hint={TEMPLATE_IMPORT_WORDS.menu.hint} onPress={then(onImportTemplates)} />
        </>
      )}
      <Divider inset={0} />
      <MenuRow role="menuitem" icon="uploadFile" iconColor={color.ink} label={IMPORT_MENU.label} hint={IMPORT_MENU.hint} onPress={then(onImport)} />
      {canExport && (
        <>
          <Divider inset={0} />
          <MenuRow role="menuitem" icon="download" iconColor={color.ink} label={EXPORT_MENU.label} hint={EXPORT_MENU.hint} onPress={then(onExport)} />
        </>
      )}
      <Divider inset={0} />
      <MenuRow role="menuitem" icon="delete" iconColor={color.rust} label="Delete topic" labelColor={color.rust} onPress={then(onDelete)} />
    </AnchoredMenu>
  );
}
