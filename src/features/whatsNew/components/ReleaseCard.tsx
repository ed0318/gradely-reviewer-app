import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { color, font } from '@/theme/theme';
import { formatReleaseDate } from '../formatReleaseDate';
import type { Release } from '../releases';

/** gradely-app's release card: "Version x.y" on the left, the day on the right, the notes as bullets. */
export function ReleaseCard({ release }: { release: Release }) {
  return (
    <Card style={styles.card}>
      <View style={styles.release}>
        <View style={styles.head}>
          <Text style={styles.version}>Version {release.version}</Text>
          {release.date !== null && <Text style={styles.date}>{formatReleaseDate(release.date)}</Text>}
        </View>
        <View style={styles.notes}>
          {release.notes.map((note) => (
            <View key={note} style={styles.noteRow}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.noteText}>{note}</Text>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

const NOTE_TEXT = { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 20, color: color.inkMuted } as const;

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  release: { paddingHorizontal: 18, paddingVertical: 16, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  version: { fontFamily: font.title, fontSize: 18, color: color.ink },
  date: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  notes: { gap: 4 },
  noteRow: { flexDirection: 'row', gap: 8 },
  bullet: NOTE_TEXT,
  noteText: { ...NOTE_TEXT, flex: 1 },
});
