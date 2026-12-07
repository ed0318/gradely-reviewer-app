import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { color, font } from '@/theme/theme';

type Props = {
  icon: IconName;
  title: string;
  subtitle: string | null;
  /** A second muted line, e.g. how many ads are left. */
  detail?: string | null;
  accessibilityLabel: string;
  onPress: () => void;
};

/** A row of the Points tab: a round icon, a title with up to two lines under it, and a chevron. At least 56 high. */
export function PointsActionRow({ icon, title, subtitle, detail, accessibilityLabel, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: color.ripple }}
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <View style={styles.iconDisc} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Icon name={icon} size={19} color={color.primary} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      <Icon name="chevronRight" size={19} color={color.chevron} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 18, paddingVertical: 10 },
  pressed: { backgroundColor: color.paper },
  iconDisc: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: color.primaryTint },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  detail: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
});
