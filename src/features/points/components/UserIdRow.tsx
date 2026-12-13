import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FormMessage } from '@/components/FormMessage';
import { InlineActionButton } from '@/components/InlineActionButton';
import { useOwnUserId } from '@/features/account/hooks/useOwnUserId';
import { usePublicIdActions, USER_ID_COPIED_NOTE } from '@/features/account/hooks/usePublicIdActions';
import { describeSpokenUserId } from '@/lib/publicId';
import { color, font } from '@/theme/theme';

const OFFLINE_LINE = 'Connect to see your User ID.';
const HINT = 'Share it so a friend can send you points.';

/**
 * "Your User ID" under the Points actions: the receiving half of Send, one tap from the
 * balance instead of four taps into Profile. Copy puts exactly the 7 characters on the clipboard.
 * Profile stays the place that explains the ID in full.
 */
export function UserIdRow() {
  const publicId = useOwnUserId();
  const { copy, isCopiedShown } = usePublicIdActions(publicId);
  return (
    <View style={styles.root}>
      <View style={styles.line}>
        <View style={styles.text}>
          <Text style={styles.label}>YOUR USER ID</Text>
          {publicId ? (
            <Text style={styles.value} accessible accessibilityLabel={describeSpokenUserId(publicId)} numberOfLines={1}>
              {publicId}
            </Text>
          ) : (
            <Text style={styles.offline}>{OFFLINE_LINE}</Text>
          )}
        </View>
        {publicId && <InlineActionButton label="Copy" icon="copy" accessibilityLabel="Copy your User ID" onPress={copy} />}
      </View>
      <FormMessage text={isCopiedShown ? USER_ID_COPIED_NOTE : null} tone="saved" />
      <Text style={styles.hint}>{HINT}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
  value: { fontFamily: font.monoStrong, fontSize: 18, letterSpacing: 1, color: color.ink },
  offline: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 20, color: color.inkMuted },
  hint: { fontFamily: font.uiRegular, fontSize: 12, lineHeight: 17, color: color.inkMuted },
});
