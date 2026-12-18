import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Note } from '@/components/Note';
import { PrimaryPill } from '@/components/PrimaryPill';
import { Row } from '@/components/Row';
import { Sheet } from '@/components/Sheet';
import { useControlledSheet } from '@/components/useControlledSheet';
import { color, font } from '@/theme/theme';
import type { ExamMusicControls } from '../hooks/useExamMusic';
import { describeRepeatPill, describeRepeatSpoken, nextRepeatMode } from '../musicWording';

type Props = { visible: boolean; music: ExamMusicControls; onClose: () => void };

const KIND_WORDS = { builtin: 'Built-in', file: 'Your song', link: 'Link' } as const;

/** The mini-player: the track, previous / play / next, Shuffle and Repeat (the saved Settings values), and a way to turn music off for this exam. Never blocks the exam. */
export function MusicPlayerSheet({ visible, music, onClose }: Props) {
  const { sheetRef, onOpenChange } = useControlledSheet(visible, onClose);
  const { bottom } = useSafeAreaInsets();
  // Tracks that can play: not failed, and not a link while offline.
  const skippedLinks = music.isSkippingLinks ? (music.offlineLinkCount ?? 1) : 0;
  const canMove = music.trackCount - music.failedTrackIds.length - skippedLinks > 1;
  const track = music.currentTrack;
  const subtitle = track ? (music.isLoading ? 'Loading…' : `${KIND_WORDS[track.kind]} · ${music.position} of ${music.trackCount}`) : 'Nothing playing';
  const problem = music.isSkippingLinks ? 'Links need the internet, so they are skipped.' : music.failedTrackIds.length > 0 ? 'A track could not play, so it was skipped. You can see which one in Settings.' : null;

  return (
    <Sheet ref={sheetRef} onOpenChange={onOpenChange} isScrollable>
      <BottomSheetScrollView stickyHeaderIndices={[0]} contentContainerStyle={{ paddingBottom: 16 + bottom }} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            Music
          </Text>
          <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Close the music player">
            <Icon name="close" size={22} color={color.inkMuted} />
          </Pressable>
        </View>
        <View style={styles.body}>
          {music.isTurnedOffForThisExam ? (
            <>
              <Note tone="neutral" icon="info" text="Music is off for this exam." />
              <Button label="Turn music on for this exam" onPress={music.turnOnForThisExam} />
            </>
          ) : music.isNothingPlayable ? (
            <>
              <Note tone="neutral" icon="info" text="No track can play right now. Your exam is not affected." />
              <Button label="Turn music off for this exam" variant="quiet" onPress={music.turnOffForThisExam} />
            </>
          ) : (
            <>
              <Card>
                <View accessibilityLiveRegion="polite">
                  <Row leading={<Icon name="musicNote" size={19} color={color.primary} />} title={track?.title ?? 'Nothing playing'} subtitle={subtitle} />
                </View>
              </Card>
              <View style={styles.transport}>
                {canMove ? <PrimaryPill tone="sheet" icon="skipPrevious" accessibilityLabel="Previous track" onPress={music.previous} style={styles.skip} /> : null}
                <Button
                  label={music.isPlaying || (music.isLoading && !music.isPausedByPerson) ? 'Pause' : 'Play'}
                  leading={<Icon name={music.isPlaying || (music.isLoading && !music.isPausedByPerson) ? 'pause' : 'playArrow'} size={20} color={color.onPrimary} />}
                  onPress={music.togglePlay}
                  style={styles.play}
                />
                {canMove ? <PrimaryPill tone="sheet" icon="skipNext" accessibilityLabel="Next track" onPress={music.next} style={styles.skip} /> : null}
              </View>
              <View style={styles.pills}>
                <PrimaryPill
                  tone={music.isShuffleOn ? 'navy' : 'sheet'}
                  icon="shuffle"
                  label={`Shuffle: ${music.isShuffleOn ? 'on' : 'off'}`}
                  accessibilityLabel={music.isShuffleOn ? 'Shuffle, on' : 'Shuffle, off'}
                  onPress={music.toggleShuffle}
                  style={styles.pill}
                />
                <PrimaryPill
                  tone={music.repeat === 'off' ? 'sheet' : 'navy'}
                  icon={music.repeat === 'one' ? 'repeatOnce' : 'repeat'}
                  label={describeRepeatPill(music.repeat)}
                  accessibilityLabel={describeRepeatSpoken(music.repeat)}
                  onPress={() => music.setRepeat(nextRepeatMode(music.repeat))}
                  style={styles.pill}
                />
              </View>
              {problem ? <Note tone="warn" icon="warning" text={problem} /> : null}
              <Button label="Turn music off for this exam" variant="quiet" onPress={music.turnOffForThisExam} />
            </>
          )}
        </View>
      </BottomSheetScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12, backgroundColor: color.sheet },
  title: { flex: 1, fontFamily: font.title, fontSize: 24, lineHeight: 29, color: color.ink },
  close: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 14, paddingHorizontal: 20 },
  transport: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  skip: { minWidth: 52, minHeight: 52 },
  play: { flex: 1 },
  pills: { flexDirection: 'row', gap: 10 },
  pill: { flex: 1 },
});
