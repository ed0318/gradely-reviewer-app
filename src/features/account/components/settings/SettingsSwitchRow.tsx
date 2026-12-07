import React from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { color, font } from '@/theme/theme';

type Props = { icon: IconName; label: string; hint?: string; isOn: boolean; onToggle: (isOn: boolean) => void };

/**
 * A settings row that is a switch. The whole row is the toggle, as gradely-app's
 * RecitationSwitch is, so the target is the row and not the small thumb; the
 * Switch itself is hidden from screen readers, which hear one switch with its state.
 */
export function SettingsSwitchRow({ icon, label, hint, isOn, onToggle }: Props) {
  return (
    <Pressable
      onPress={() => onToggle(!isOn)}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      android_ripple={{ color: color.ripple }}
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <Icon name={icon} size={19} color={color.inkMuted} />
      <View style={styles.words}>
        <Text style={styles.title}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Switch
        value={isOn}
        onValueChange={onToggle}
        trackColor={{ true: color.primary, false: color.line }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 18, paddingVertical: 10 },
  pressed: { backgroundColor: color.paper },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  hint: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
});
