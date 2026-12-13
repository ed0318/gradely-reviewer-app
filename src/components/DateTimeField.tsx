import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { color, font, radius } from '@/theme/theme';
import { Icon } from './Icon';

type Props = {
  label: string;
  mode: 'date' | 'time';
  value: Date;
  onChange: (picked: Date) => void;
  minimumDate?: Date;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const readDate = (value: Date) => value.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
const readTime = (value: Date) => value.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/**
 * A date or time field that opens the platform's own picker: gradely-app's
 * DateTimeField, the same row (label, 50 tall, icon at the end) and the same
 * picker behaviour. It takes and hands back a `Date` read in the phone's own
 * format, where gradely-app's takes the stored strings and the teacher's
 * date and time preferences, which Reviewer has neither of.
 *
 * Android puts the picker in its own dialog and dismisses it itself, so it is
 * mounted only while open. iOS draws it as a view, opened inline under the
 * row so it is not a second modal over a modal: a date as the calendar (a
 * tapped day is a whole answer, so it closes), a time as wheels (which report
 * every stop on the way, so they stay open).
 *
 * The `Date`'s own fields are what is shown and what comes back, so a caller
 * hands over Manila's wall clock in them (`manilaWallClockDate`) and reads the
 * pick by its fields (`manilaEpochOfWallClock`); the phone's zone never counts.
 */
export function DateTimeField({ label, mode, value, onChange, minimumDate, disabled, style }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const shown = mode === 'date' ? readDate(value) : readTime(value);

  const handleValue = (_event: unknown, picked: Date) => {
    if (Platform.OS === 'android' || mode === 'date') setIsOpen(false);
    onChange(picked);
  };

  return (
    <View style={style}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={[styles.row, isOpen && styles.rowOpen, disabled && styles.rowDisabled]}
        onPress={() => setIsOpen((wasOpen) => !wasOpen)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled, expanded: isOpen }}
        accessibilityLabel={disabled ? `${label}: ${shown}` : `${label}: ${shown}. Change`}
      >
        <Text style={styles.value}>{shown}</Text>
        <Icon name={mode === 'date' ? 'event' : 'clock'} size={18} color={color.inkMuted} />
      </Pressable>

      {isOpen && !disabled && (
        <View style={Platform.OS === 'ios' ? styles.iosWell : undefined}>
          <DateTimePicker
            value={value}
            mode={mode}
            display={Platform.OS === 'ios' ? (mode === 'date' ? 'inline' : 'spinner') : 'default'}
            accentColor={color.primary}
            onValueChange={handleValue}
            onDismiss={() => setIsOpen(false)}
            minimumDate={minimumDate}
            themeVariant="light"
            style={Platform.OS === 'ios' && mode === 'time' ? styles.iosWheels : undefined}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    borderRadius: radius.field,
    height: 50,
    paddingHorizontal: 16,
  },
  rowOpen: { backgroundColor: color.field },
  rowDisabled: { backgroundColor: color.rule },
  value: { flex: 1, minWidth: 0, fontFamily: font.uiRegular, fontSize: 15, color: color.ink },
  iosWell: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, borderRadius: radius.field, marginTop: 8, overflow: 'hidden' },
  iosWheels: { height: 168 },
});
