import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AnchoredMenu, useMenuAnchor } from '@/components/AnchoredMenu';
import { Divider } from '@/components/Divider';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { color, font, radius } from '@/theme/theme';

export type FilterMenuOption<Value extends string> = {
  value: Value;
  label: string;
  /** Shown at the right of the row, and read with the label. */
  count?: number;
  /** What a screen reader says for the row, when the label alone is not enough ("Essay, 3 questions"). */
  accessibilityLabel?: string;
  /** Dimmed, and a tap does nothing (the menu stays open). */
  isDisabled?: boolean;
};

type Props<Value extends string> = {
  value: Value;
  options: ReadonlyArray<FilterMenuOption<Value>>;
  menuTitle: string;
  buttonLabel: string;
  buttonHint: string;
  /** A choice other than the default is on: a primary border and tint, so it never rests on colour alone. */
  isActive?: boolean;
  isDisabled?: boolean;
  onChange: (value: Value) => void;
};

const MENU_WIDTH = 240;
const MENU_WIDTH_WITH_COUNTS = 260;

/**
 * The 44 pt filter button of gradely-app's Exams filter row, with the menu it opens from itself: one
 * choice at a time, the chosen one checked. Reviewer-only (gradely-app's lists sort, they do not filter).
 */
export function FilterMenuButton<Value extends string>({ value, options, menuTitle, buttonLabel, buttonHint, isActive = false, isDisabled = false, onChange }: Props<Value>) {
  const { ref, anchor, open, close } = useMenuAnchor();
  const hasCounts = options.some((option) => option.count !== undefined);
  return (
    <View ref={ref} collapsable={false}>
      <Pressable
        onPress={open}
        disabled={isDisabled}
        android_ripple={RIPPLE}
        style={({ pressed }) => [styles.button, isActive && styles.buttonActive, isDisabled && styles.buttonDisabled, IOS && pressed && IOS_DIM]}
        accessibilityRole="button"
        accessibilityLabel={buttonLabel}
        accessibilityHint={buttonHint}
        accessibilityState={{ disabled: isDisabled }}
      >
        <Icon name="filter" size={20} color={color.primary} />
      </Pressable>
      <AnchoredMenu anchor={anchor} title={menuTitle} width={hasCounts ? MENU_WIDTH_WITH_COUNTS : MENU_WIDTH} onClose={close}>
        {options.map((option, index) => {
          const isOn = option.value === value;
          const isOff = option.isDisabled === true && !isOn;
          const tone = isOff ? color.inkMuted : undefined;
          return (
            <React.Fragment key={option.value}>
              {index > 0 && <Divider inset={0} />}
              <Pressable
                style={styles.item}
                onPress={() => {
                  if (isOff) return;
                  close();
                  if (!isOn) onChange(option.value);
                }}
                accessibilityRole="menuitem"
                accessibilityLabel={option.accessibilityLabel}
                accessibilityState={isOff ? { selected: isOn, disabled: true } : { selected: isOn }}
              >
                <Text style={[styles.itemLabel, isOn && { color: color.primary }, tone ? { color: tone } : null]}>{option.label}</Text>
                {option.count !== undefined && <Text style={[styles.itemCount, tone ? { color: tone } : null]}>{option.count}</Text>}
                <View style={styles.check}>{isOn && <Icon name="check" size={18} color={color.primary} />}</View>
              </Pressable>
            </React.Fragment>
          );
        })}
      </AnchoredMenu>
    </View>
  );
}

const styles = StyleSheet.create({
  // Same height, fill and corners as SearchField, so the two read as one row. The border is always
  // reserved (transparent at rest) so the active state shifts nothing.
  button: {
    ...PRESS_CLIP,
    width: 44,
    height: 44,
    borderRadius: radius.field,
    backgroundColor: color.field,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonActive: { backgroundColor: color.primaryTint, borderColor: color.primary },
  buttonDisabled: { opacity: 0.45 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 18 },
  itemLabel: { flex: 1, minWidth: 0, fontFamily: font.rowTitle, fontSize: 15, color: color.ink },
  itemCount: { fontFamily: font.mono, fontSize: 12, color: color.inkMuted },
  check: { width: 18, alignItems: 'center' },
});
