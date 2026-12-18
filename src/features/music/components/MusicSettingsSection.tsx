import React from 'react';
import { useRouter } from 'expo-router';
import { SettingsSection } from '@/features/account/components/settings/SettingsSection';
import { usePreferences } from '@/features/preferences/hooks/usePreferences';
import { BUILTIN_TRACKS } from '../builtinTracks';
import { listPlayableTracks } from '../listPlayableTracks';
import { describeMusicSummary } from '../musicWording';

/** Settings' "Music" group, after Study goals: one row that opens Settings › Music. Not drawn until the preferences are read. */
export function MusicSettingsSection() {
  const router = useRouter();
  const { status, preferences } = usePreferences();
  if (status === 'loading') return null;
  const { music } = preferences;
  return (
    <SettingsSection
      icon="musicNote"
      title="Music"
      summary={describeMusicSummary(music.isOn, listPlayableTracks(music, BUILTIN_TRACKS).length)}
      rows={[{ icon: 'musicNote', label: 'Music during exams', hint: 'Your own songs while you take an exam.', value: music.isOn ? 'On' : 'Off', onPress: () => router.push('/settings/music' as Parameters<typeof router.push>[0]) }]}
    />
  );
}
