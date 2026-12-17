import React, { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { NewTopicChooser } from './NewTopicChooser';
import { NewTopicDialog } from './NewTopicDialog';

/**
 * What the New topic buttons open: the chooser first (Import a template, or Write my own questions), then either the
 * template list or the existing New topic dialog. Used by the Topics tab and by Home's "New topic" card.
 */
export function NewTopicFlow({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [isWriting, setIsWriting] = useState(false);

  const importTemplate = useCallback(() => {
    onClose();
    router.push({ pathname: '/templates', params: { mode: 'import' } });
  }, [onClose]);
  const writeOwn = useCallback(() => setIsWriting(true), []);
  const closeDialog = useCallback(() => {
    setIsWriting(false);
    onClose();
  }, [onClose]);

  return (
    <>
      <NewTopicChooser visible={visible && !isWriting} onClose={onClose} onImportTemplate={importTemplate} onWriteOwn={writeOwn} />
      <NewTopicDialog visible={isWriting} onClose={closeDialog} />
    </>
  );
}
