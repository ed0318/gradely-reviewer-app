import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  /** The − and + buttons. */
  onStep: (direction: 1 | -1) => void;
  fewerLabel: string;
  moreLabel: string;
  /** The box's accessible name. */
  inputLabel: string;
  maxLength: number;
  isDisabled?: boolean;
  /** The − button alone is off (the value is at its lowest): dimmed, and read as dimmed. */
  isFewerDisabled?: boolean;
  /** The + button alone is off (the value is at its highest). */
  isMoreDisabled?: boolean;
  /** The box's edge turns rust, as the sign-in fields do. */
  hasError?: boolean;
  onBlur?: () => void;
};

function StepButton({ label, direction, isDisabled, onPress }: { label: string; direction: 1 | -1; isDisabled: boolean; onPress: (direction: 1 | -1) => void }) {
  return (
    <Pressable
      onPress={() => onPress(direction)}
      disabled={isDisabled}
      style={[styles.step, isDisabled && styles.dimmed]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
    >
      {direction === 1 ? <Icon name="add" size={20} color={color.primary} /> : <Text style={styles.minus}>−</Text>}
    </Pressable>
  );
}

/** A number box with − and + beside it: typed or stepped, whole numbers. Used by the exam-cost calculator and Send points. */
export function StepperField({ value, onChangeText, onStep, fewerLabel, moreLabel, inputLabel, maxLength, isDisabled = false, isFewerDisabled = false, isMoreDisabled = false, hasError = false, onBlur }: Props) {
  return (
    <View style={styles.stepper}>
      <StepButton label={fewerLabel} direction={-1} isDisabled={isDisabled || isFewerDisabled} onPress={onStep} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onBlur={onBlur}
        editable={!isDisabled}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={maxLength}
        selectTextOnFocus
        accessibilityLabel={inputLabel}
        style={[styles.input, hasError && styles.inputError, isDisabled && styles.dimmed]}
      />
      <StepButton label={moreLabel} direction={1} isDisabled={isDisabled || isMoreDisabled} onPress={onStep} />
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  // Not the mono face: it draws U+2212 like a hyphen.
  minus: { fontFamily: font.uiBold, fontSize: 26, lineHeight: 30, color: color.primary },
  input: { width: 64, height: 44, textAlign: 'center', borderRadius: radius.field, borderWidth: 1.5, borderColor: color.primary, backgroundColor: color.surface, fontFamily: font.monoStrong, fontSize: 18, color: color.ink, padding: 0 },
  inputError: { borderColor: color.rust },
  dimmed: { opacity: 0.45 },
});
