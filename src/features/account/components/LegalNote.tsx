import React from 'react';
import { StyleSheet } from 'react-native';
import { LegalConfirmationLine } from './LegalConfirmationLine';

/** The Log in tab's note. A first Google or Apple tap there also makes an account, so it carries the 18+ confirmation too. */
export const LOG_IN_LEGAL_LEAD = "By continuing, you confirm you're 18 or older and agree to the";

export function LegalNote() {
  return <LegalConfirmationLine lead={LOG_IN_LEGAL_LEAD} style={styles.note} />;
}

const styles = StyleSheet.create({
  note: { marginTop: 26 },
});
