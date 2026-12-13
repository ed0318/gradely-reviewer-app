import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, space } from '@/theme/theme';
import { BackBar } from './BackBar';
import { SeasonHeaderBlock } from './season/SeasonHeaderBlock';

type Props = {
  /** What the Back control says: the screen it returns to. */
  backLabel: string;
  eyebrow: string;
  title: string;
  /** On the bar's right: a save indicator, a menu. */
  trailing?: React.ReactNode;
  /** Back does something other than leave the screen (Send steps back through its own steps). */
  onBack?: () => void;
  /** Back is dimmed and does nothing: a send in flight cannot be left. */
  isBackDisabled?: boolean;
};

/**
 * The top of a pushed screen, one shape for all of them: the back bar, then a
 * small eyebrow over a 30pt title, both on the season's header (as gradely-app's
 * profile, Settings and class screens draw it). Every pushed screen that has a
 * title block uses this, with an eyebrow, so none is taller or placed differently
 * from the next.
 */
export function PushedScreenHeader({ backLabel, eyebrow, title, trailing, onBack, isBackDisabled }: Props) {
  return (
    <SeasonHeaderBlock clearRight={trailing != null}>
      <BackBar label={backLabel} trailing={trailing} onPress={onBack} isDisabled={isBackDisabled} />
      <View style={styles.header}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      </View>
    </SeasonHeaderBlock>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 16 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.headerInkMuted },
  // A fixed line height, so the font's own metrics cannot make one screen's title block taller than another's.
  title: { fontFamily: font.title, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: color.headerInk, marginTop: 6 },
});
