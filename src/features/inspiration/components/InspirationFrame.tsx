import React from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, space } from '@/theme/theme';

type Props = {
  /** Drawn first, behind everything: the art. */
  behind: React.ReactNode;
  /** Absolutely placed pieces over the art: the logo. */
  overlay: React.ReactNode;
  /** The quiet link between the text and the button. */
  link: React.ReactNode;
  button: React.ReactNode;
  children: React.ReactNode;
};

/** The text region starts at y 262 on the 390 pt reference phone, clear of the sun's rings (they end at y 204). */
const REGION_TOP = 262;
const REFERENCE_WIDTH = 390;
const SIDE_PADDING = 28;

/** White page, art behind, a centred text region that scrolls when it must, and the button pinned under it. */
export function InspirationFrame({ behind, overlay, link, button, children }: Props) {
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View style={styles.root}>
      {behind}
      <View style={styles.column}>
        <ScrollView
          style={[styles.flex, { marginTop: REGION_TOP * Math.min(1, width / REFERENCE_WIDTH) }]}
          contentContainerStyle={styles.content}
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        <View style={styles.link}>{link}</View>
        <View style={[styles.button, { paddingBottom: bottom + space.footerBottom }]}>{button}</View>
      </View>
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas },
  // On a tablet the content keeps to a 440 column; the art keeps the window's width.
  column: { flex: 1, width: '100%', maxWidth: 440, alignSelf: 'center' },
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 8, paddingHorizontal: SIDE_PADDING },
  link: { alignItems: 'center' },
  button: { paddingTop: 4, paddingHorizontal: SIDE_PADDING },
});
