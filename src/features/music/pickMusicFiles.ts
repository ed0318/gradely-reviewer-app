import type { PickedAudio } from './musicActions';

/** The picker's side of "Add from phone": audio files only, several at once, each handed back as a cached copy. Null when the person backs out. Rejects when this build has no picker. */
export async function pickMusicFiles(): Promise<PickedAudio[] | null> {
  // Loaded when used, so a build made before the picker was added still opens.
  const picker = await import('expo-document-picker');
  const picked = await picker.getDocumentAsync({ type: 'audio/*', multiple: true, copyToCacheDirectory: true });
  if (picked.canceled) return null;
  return picked.assets.map((asset) => ({ uri: asset.uri, name: asset.name }));
}
