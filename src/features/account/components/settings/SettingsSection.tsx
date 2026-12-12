import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/Card';
import { Collapsible } from '@/components/Collapsible';
import { Divider } from '@/components/Divider';
import { Icon, type IconName } from '@/components/Icon';
import { TourTarget } from '@/features/tour/TourTarget';
import type { TargetId } from '@/features/tour/steps';
import { color } from '@/theme/theme';
import { SettingsRows, type SettingRow } from './SettingsRows';

/** One folded group, as in gradely-app: its name and a summary line, the rows once tapped. */
export function SettingsSection({
  icon,
  leading,
  title,
  summary,
  badge,
  badgeColor,
  rows,
  tourTarget,
}: {
  icon?: IconName;
  /** Drawn in place of the icon box, when the group has its own mark (From Gradely's brand tile). */
  leading?: ReactNode;
  title: string;
  summary: string;
  /** A short flag shown while folded, for something worth seeing unopened. */
  badge?: string;
  badgeColor?: string;
  rows: SettingRow[];
  /** The tour can light this group up (its Show me). */
  tourTarget?: TargetId;
}) {
  const card = (
    <Card style={styles.card}>
      <Collapsible
        minHeight={60}
        leading={
          leading ?? (
            <View style={styles.icon}>
              {icon ? <Icon name={icon} size={18} color={color.primary} /> : null}
            </View>
          )
        }
        title={title}
        subtitle={summary}
        trailingText={badge}
        trailingTextColor={badgeColor}
      >
        <Divider />
        <SettingsRows rows={rows} />
      </Collapsible>
    </Card>
  );
  return tourTarget ? <TourTarget id={tourTarget}>{card}</TourTarget> : card;
}

const styles = StyleSheet.create({
  card: { marginBottom: 10 },
  icon: { width: 32, height: 32, borderRadius: 8, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
});
