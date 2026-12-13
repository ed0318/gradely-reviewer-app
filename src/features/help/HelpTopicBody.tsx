import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '@/theme/theme';
import type { HelpBlock } from './helpTopics';

/** One topic's answer: paragraphs and numbered steps, in the order they are written. */
export function HelpTopicBody({ blocks }: { blocks: readonly HelpBlock[] }) {
  return (
    <View style={styles.body}>
      {blocks.map((block) =>
        typeof block === 'string' ? (
          <Text key={block} style={styles.text}>
            {block}
          </Text>
        ) : (
          <View key={block.steps[0]} style={styles.steps}>
            {block.steps.map((step, index) => (
              <View key={step} style={styles.step}>
                <Text style={styles.marker}>{`${index + 1}.`}</Text>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>
        ),
      )}
    </View>
  );
}

const TEXT = { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 20, color: color.inkMuted } as const;

const styles = StyleSheet.create({
  body: { paddingHorizontal: 18, paddingBottom: 16, paddingTop: 2, gap: 10 },
  text: TEXT,
  steps: { gap: 4 },
  step: { flexDirection: 'row', gap: 8 },
  marker: { ...TEXT, minWidth: 16 },
  stepText: { ...TEXT, flex: 1 },
});
