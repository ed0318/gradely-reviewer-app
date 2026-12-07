import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Paper } from '@/components/Paper';
import { SEASON_PAGE_BAND_CLEARANCE, SeasonPageBand } from '@/components/season/SeasonPageBand';
import { AUTH_FRAME, useSystemInsets } from '@/layout/useLayout';
import { color } from '@/theme/theme';

type AuthScreenProps = {
  children: React.ReactNode;
  /** Above the scroll: the back bar. It brings the season's band with it. */
  header?: React.ReactNode;
  /** Pinned under the scroll: the screen's buttons. */
  footer?: React.ReactNode;
};

/**
 * gradely-app's sign-in, forgot-password and reset-password page: ruled paper, a column at most `AUTH_FRAME` wide,
 * keyboard-aware. A page with a `header` (a BackBar) starts below the status bar like any pushed screen; one without
 * gets the season's page band and starts its content below it (the classic book keeps its fixed 104).
 */
export function AuthScreen({ children, header, footer }: AuthScreenProps) {
  const inset = useSystemInsets();
  const hasOwnBand = header !== undefined;
  const topPadding = hasOwnBand ? 24 : SEASON_PAGE_BAND_CLEARANCE === 0 ? 104 : inset.top + SEASON_PAGE_BAND_CLEARANCE + 8;
  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: hasOwnBand ? inset.top : 0, paddingBottom: inset.bottom }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Paper />
      {!hasOwnBand && <SeasonPageBand />}
      <View style={AUTH_FRAME}>
        {header}
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: topPadding, paddingBottom: hasOwnBand ? 24 : 40 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.canvas, alignItems: 'center' },
  content: { paddingHorizontal: 24 },
  footer: { paddingHorizontal: 24, paddingBottom: 30, gap: 12 },
});
