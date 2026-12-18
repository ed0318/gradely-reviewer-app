import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Eyebrow } from '@/components/Eyebrow';
import { Note } from '@/components/Note';
import { color, font } from '@/theme/theme';
import { MAX_MUSIC_FILES } from '../musicLimits';
import { describeFileRefusal } from '../musicWording';
import type { MusicStatus } from '../hooks/useMusicScreen';
import { MusicAddBar } from './MusicAddBar';
import { MusicPlaybackCard } from './MusicPlaybackCard';
import { MusicStatusNote } from './MusicStatusNote';

type Screen = ReturnType<typeof import('../hooks/useMusicScreen').useMusicScreen>;

/** Everything above the person's tracks: the playback card, the Add buttons, the notes and the "Your tracks" heading. */
export function MusicListIntro({ screen, trackCount }: { screen: Screen; trackCount: number }) {
  const { music } = screen;
  const message: MusicStatus = screen.message;
  return (
    <>
      <MusicPlaybackCard
        isOn={music.isOn}
        isShuffleOn={music.isShuffleOn}
        repeat={music.repeat}
        onToggleOn={screen.setMusicOn}
        onToggleShuffle={screen.setShuffle}
        onChangeRepeat={screen.setRepeat}
      />
      <MusicAddBar isAdding={screen.isAdding} isSongsFull={screen.isSongsFull} isLinksFull={screen.isLinksFull} onAddSongs={() => void screen.addSongs()} onAddLink={screen.openLink} />
      <Note
        tone="neutral"
        icon="info"
        style={styles.note}
        text={`MP3, M4A, AAC or WAV files, up to 25 MB each. You can add ${MAX_MUSIC_FILES} songs.${screen.isIos ? ' On iPhone, songs come from the Files app. Songs in the Apple Music app cannot be added.' : ''}`}
      />
      {screen.isSongsFull ? (
        <Note tone="neutral" icon="info" style={styles.note} text={describeFileRefusal({ name: '', reason: screen.isLinksFull ? 'list_full' : 'too_many' })} />
      ) : null}
      <MusicStatusNote message={message} onClear={screen.clearMessage} />
      {screen.isNothingOn ? <Note tone="warn" icon="warning" style={styles.note} text="No track is turned on. Turn one on to hear music during exams." /> : null}
      {screen.isOffline && screen.hasLink ? (
        <Note tone="neutral" icon="wifi" style={styles.note} text="You are offline. Links need the internet. Songs on this phone and the built-in piano still play." />
      ) : null}
      <Eyebrow label="YOUR TRACKS" count={trackCount} />
      <Text style={styles.count}>{screen.fileCount} of {MAX_MUSIC_FILES} songs from your phone</Text>
    </>
  );
}

const styles = StyleSheet.create({
  note: { marginBottom: 12 },
  count: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginBottom: 9, marginTop: -3 },
});
