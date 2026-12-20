import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { locateCardSlice } from '@/components/locateCardSlice';
import { EmptyState } from '@/components/EmptyState';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { AddMusicLinkDialog } from '@/features/music/components/AddMusicLinkDialog';
import { MusicListIntro } from '@/features/music/components/MusicListIntro';
import { MusicListOutro } from '@/features/music/components/MusicListOutro';
import { MusicLoadingBones } from '@/features/music/components/MusicLoadingBones';
import { MusicTrackPager } from '@/features/music/components/MusicTrackPager';
import { MusicTrackRow } from '@/features/music/components/MusicTrackRow';
import { useMusicScreen } from '@/features/music/hooks/useMusicScreen';
import { describeTrackSubtitle } from '@/features/music/musicWording';
import type { MusicTrack } from '@/features/preferences/preferenceTypes';
import { color, radius, space } from '@/theme/theme';

/** Settings › Music: whether music plays in exams, and the tracks to play. Songs and links are the person's; the built-in piano is below. */
export default function MusicSettingsScreen() {
  const screen = useMusicScreen();
  const { music, visibleTracks, trackPager, failedIds, isOffline, fileSizeTexts, setTrackOn, requestRemove, previewId, previewPhase, togglePreview } = screen;
  const listState = useMemo(() => ({ failedIds, previewId, previewPhase }), [failedIds, previewId, previewPhase]);

  const renderTrack = useCallback(
    ({ item, index }: { item: MusicTrack; index: number }) => {
      const subtitle = describeTrackSubtitle({ kind: item.kind, hasFailed: failedIds.has(item.id), isOffline, sizeText: fileSizeTexts[item.id], durationMs: item.durationMs });
      // With a Prev / Next row below, the last track shown does not close the card: that row does.
      const { isFirst, isLast } = locateCardSlice(index, visibleTracks.length, trackPager.isShown);
      return (
        <View style={[styles.rowFrame, isFirst && styles.first, isLast && styles.last]}>
          {index > 0 && <Divider inset={62} />}
          <MusicTrackRow
            trackId={item.id}
            title={item.title}
            subtitle={subtitle.text}
            isProblem={subtitle.isProblem}
            isOn={item.isOn}
            onToggle={setTrackOn}
            onPreview={togglePreview}
            previewPhase={previewId === item.id ? previewPhase : 'idle'}
            onRemove={requestRemove}
          />
        </View>
      );
    },
    [failedIds, isOffline, fileSizeTexts, visibleTracks.length, trackPager.isShown, setTrackOn, requestRemove, previewId, previewPhase, togglePreview],
  );

  return (
    <Screen>
      <PushedScreenHeader backLabel="Settings" eyebrow="DURING EXAMS" title="Music" />
      {screen.isReady ? (
        <FlashList
          data={visibleTracks}
          extraData={listState}
          keyExtractor={(item) => item.id}
          renderItem={renderTrack}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<MusicListIntro screen={screen} trackCount={music.tracks.length} />}
          ListEmptyComponent={
            <Card>
              <EmptyState inline icon="musicNote" title="No songs of your own yet" subtitle="Add a song from your phone or a link to an audio file. The built-in piano tracks are ready to use." />
            </Card>
          }
          ListFooterComponent={
            <>
              {trackPager.isShown ? (
                <MusicTrackPager
                  rangeText={trackPager.rangeText}
                  spokenRangeText={trackPager.spokenRangeText}
                  hasPrevious={trackPager.hasPrevious}
                  hasNext={trackPager.hasNext}
                  onPrevious={trackPager.goPrevious}
                  onNext={trackPager.goNext}
                />
              ) : null}
              <MusicListOutro disabledIds={music.disabledBuiltinIds} failedIds={failedIds} onToggle={screen.setBuiltinOn} previewId={previewId} previewPhase={previewPhase} onPreview={togglePreview} />
            </>
          }
        />
      ) : (
        <View style={styles.content}>
          <MusicLoadingBones />
        </View>
      )}
      <AddMusicLinkDialog visible={screen.isLinkOpen} onAdd={screen.addLink} onCancel={screen.closeLink} />
      {screen.confirmModal}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
  // The rows are one ruled card: FlashList cannot sit inside a Card, so each row draws its part of the frame.
  rowFrame: { backgroundColor: color.surface, borderLeftWidth: 1, borderRightWidth: 1, borderColor: color.line, overflow: 'hidden' },
  first: { borderTopWidth: 1, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
  last: { borderBottomWidth: 1, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card },
});
