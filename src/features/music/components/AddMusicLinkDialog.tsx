import React, { useState } from 'react';
import { EditorDialog, Field } from '@/components/EditorDialog';
import type { AddMusicLinkOutcome } from '../musicActions';
import { describeLinkRefusal } from '../musicWording';

type Props = { visible: boolean; onAdd: (text: string) => Promise<Exclude<AddMusicLinkOutcome, { ok: true }> | null>; onCancel: () => void };

/**
 * Add a link. The address is checked on Save, not on every key; a refusal keeps the dialog open and the text, and says why.
 * Adding works offline: a link that fails later is skipped in the exam.
 */
export function AddMusicLinkDialog({ visible, onAdd, onCancel }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  // The dialog stays mounted between uses: start empty each time it opens.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setText('');
      setError(null);
    }
  }
  const save = async () => {
    try {
      const refusal = await onAdd(text);
      setError(refusal ? describeLinkRefusal(refusal) : null);
    } catch (failure) {
      console.warn('[reviewer] link not saved', failure);
      setError('Could not save that change. Try again.');
    }
  };
  return (
    <EditorDialog
      visible={visible}
      title="Add a link"
      subtitle="Use a direct link to an MP3, M4A, AAC or WAV file. It needs the internet to play."
      error={error}
      saveLabel="Add link"
      saveDisabled={text.trim() === ''}
      dirty={text.trim() !== ''}
      onSave={() => void save()}
      onCancel={onCancel}
    >
      <Field label="LINK TO AN AUDIO FILE" value={text} onChangeText={setText} placeholder="https://example.com/song.mp3" autoCapitalize="none" autoFocus />
    </EditorDialog>
  );
}
