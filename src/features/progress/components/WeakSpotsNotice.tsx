import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import type { IconName } from '@/components/Icon';

type Props = {
  icon: IconName;
  title: string;
  subtitle: string;
  /** The action under the text (a pill or a button). */
  children?: ReactNode;
};

/** Weak spots with no sections to show: the read error and the empty states, under the scope row the view holds. */
export function WeakSpotsNotice({ icon, title, subtitle, children }: Props) {
  return (
    <View style={styles.block}>
      <EmptyState icon={icon} title={title} subtitle={subtitle} />
      {children !== undefined && <View style={styles.action}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { flex: 1 },
  action: { alignItems: 'center', paddingBottom: 16, marginTop: -16 },
});
