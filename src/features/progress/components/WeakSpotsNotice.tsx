import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import type { IconName } from '@/components/Icon';
import { space } from '@/theme/theme';

type Props = {
  icon: IconName;
  title: string;
  subtitle: string;
  /** The action under the text (a pill or a button). */
  children?: ReactNode;
};

/**
 * Weak spots with no sections to show: the read error and the empty states, under the scope row the view holds.
 * The panel reaches out past the scroll's side gutter, so it is as wide as the empty states on Exams and Topics
 * (which sit straight in the screen): the same width, the same line breaks.
 */
export function WeakSpotsNotice({ icon, title, subtitle, children }: Props) {
  return (
    <View style={styles.block}>
      <EmptyState icon={icon} title={title} subtitle={subtitle} />
      {children !== undefined && <View style={styles.action}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { flex: 1, marginHorizontal: -space.gutter },
  action: { alignItems: 'center', paddingBottom: 16, marginTop: -16 },
});
