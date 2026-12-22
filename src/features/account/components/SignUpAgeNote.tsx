import React from 'react';
import { StyleSheet } from 'react-native';
import { LegalConfirmationLine } from './LegalConfirmationLine';

/** Ed's sentence, word for word (reviewer-adults-only, decision 3): no tick, no field. The account's `created_at` is the record. */
export const SIGN_UP_AGE_LEAD = "By signing up, you confirm you're 18 or older and agree to the";

/** Sits directly under the Create account button on the sign-up tab only. */
export function SignUpAgeNote() {
  return <LegalConfirmationLine lead={SIGN_UP_AGE_LEAD} style={styles.note} />;
}

const styles = StyleSheet.create({
  note: { marginTop: 12 },
});
