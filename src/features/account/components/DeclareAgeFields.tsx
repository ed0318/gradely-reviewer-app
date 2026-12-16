import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { ComboBox } from '@/components/ComboBox';
import { FormMessage } from '@/components/FormMessage';
import { color, font } from '@/theme/theme';
import type { useDeclaredAge } from '../hooks/useDeclaredAge';
import { GuardianTick } from './GuardianTick';

export type DeclaredAgeForm = ReturnType<typeof useDeclaredAge>;

type Props = { age: DeclaredAgeForm; isBusy: boolean; onContinue: () => void; onCancel: () => void };

/** Month and Year (nothing pre-filled), the parent or guardian tick for ages 11 and 12, Continue and Cancel. */
export function DeclareAgeFields({ age, isBusy, onContinue, onCancel }: Props) {
  const isOff = !age.canContinue;
  const hint = isOff ? (age.band !== null && age.showsGuardian ? 'Tick the box to go on.' : 'Pick your month and year to go on.') : undefined;
  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        Your birth month and year
      </Text>
      <Text style={styles.body}>We use these to check that Gradely Reviewer is right for you. We keep the month and year, never the day.</Text>
      <View style={styles.fields}>
        <ComboBox label="Month" value={age.month} options={age.monthOptions} onChange={age.setMonth} placeholder="Pick a month" disabled={isBusy} />
        <ComboBox label="Year" value={age.year} options={age.yearOptions} onChange={age.setYear} placeholder="Pick a year" disabled={isBusy} />
      </View>
      {age.showsGuardian && (
        <View style={styles.guardian}>
          <Text style={styles.body}>Ask your parent or guardian first. They can read our privacy policy at gradely.ph/reviewer/privacy.</Text>
          <GuardianTick isTicked={age.isGuardianAgreed} isDisabled={isBusy} onToggle={() => age.setGuardianAgreed(!age.isGuardianAgreed)} />
        </View>
      )}
      <FormMessage text={age.message} />
      <View style={styles.buttons}>
        <Button
          label="Continue"
          onPress={onContinue}
          isBusy={isBusy}
          isDisabled={isOff}
          accessibilityLabel={isBusy ? 'Please wait' : 'Continue'}
          accessibilityHint={hint}
        />
        <Button label="Cancel" variant="quiet" onPress={onCancel} isDisabled={isBusy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  title: { fontFamily: font.sheetTitle, fontSize: 19, letterSpacing: -0.3, color: color.ink, textAlign: 'center' },
  body: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.inkMuted, textAlign: 'center' },
  fields: { gap: 10, marginTop: 4 },
  guardian: { gap: 2 },
  buttons: { gap: 4, marginTop: 10 },
});
