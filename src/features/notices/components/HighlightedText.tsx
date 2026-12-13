import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { color } from '@/theme/theme';

/** The text with each match of the search marked, the way a highlighter would. Case does not matter; the text keeps its own case. */
export function HighlightedText({ text, search }: { text: string; search: string }) {
  if (!search) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = search.toLowerCase();
  const parts: React.ReactNode[] = [];
  let from = 0;
  for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, from)) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <Text key={at} style={styles.mark}>
        {text.slice(at, at + needle.length)}
      </Text>,
    );
    from = at + needle.length;
  }
  parts.push(text.slice(from));
  return <>{parts}</>;
}

const styles = StyleSheet.create({ mark: { backgroundColor: color.highlight } });
