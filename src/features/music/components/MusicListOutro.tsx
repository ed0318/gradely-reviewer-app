import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/Row';
import { color, font } from '@/theme/theme';
import { BUILTIN_TRACKS } from '../builtinTracks';
import type { PreviewPhase } from '../hooks/useTrackPreview';
import { describeTrackSubtitle } from '../musicWording';
import { BuiltInCreditsSheet } from './BuiltInCreditsSheet';
import { MusicTrackRow } from './MusicTrackRow';

type Props = {
  disabledIds: readonly string[];
  failedIds: ReadonlySet<string>;
  onToggle: (id: string, isOn: boolean) => void;
  previewId: string | null;
  previewPhase: PreviewPhase;
  onPreview: (id: string) => void;
};

/** Under the person's tracks: the backups note, the built-in tracks with their switches, and the way to their credits. */
export function MusicListOutro({ disabledIds, failedIds, onToggle, previewId, previewPhase, onPreview }: Props) {
  const [isCreditsOpen, setIsCreditsOpen] = useState(false);
  return (
    <>
      <Text style={styles.footnote}>Your songs and track list stay on this phone. They are not included in backups, so add them again if you restore on a new phone.</Text>
      <Eyebrow label="BUILT-IN TRACKS" count={BUILTIN_TRACKS.length} />
      <Card>
        {BUILTIN_TRACKS.map((track, index) => {
          const subtitle = describeTrackSubtitle({ kind: 'builtin', hasFailed: failedIds.has(track.id), isOffline: false, durationMs: track.durationMs });
          return (
            <React.Fragment key={track.id}>
              {index > 0 && <Divider inset={62} />}
              <MusicTrackRow
                trackId={track.id}
                title={track.title}
                subtitle={subtitle.text}
                isProblem={subtitle.isProblem}
                isOn={!disabledIds.includes(track.id)}
                onToggle={onToggle}
                onPreview={onPreview}
                previewPhase={previewId === track.id ? previewPhase : 'idle'}
              />
            </React.Fragment>
          );
        })}
        <Divider />
        <Row minHeight={52} leading={<Icon name="info" size={19} color={color.inkMuted} />} title="About the built-in tracks" showChevron onPress={() => setIsCreditsOpen(true)} />
      </Card>
      <BuiltInCreditsSheet visible={isCreditsOpen} onClose={() => setIsCreditsOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  footnote: { fontFamily: font.rowSubtitle, fontSize: 12, lineHeight: 18, color: color.inkMuted, marginTop: 10, marginBottom: 18 },
});
