import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FormMessage } from '@/components/FormMessage';
import { Icon } from '@/components/Icon';
import { InlineActionButton } from '@/components/InlineActionButton';
import { describeSpokenUserId } from '@/lib/publicId';
import { color, font, radius } from '@/theme/theme';
import { usePublicIdActions, USER_ID_COPIED_NOTE } from '../hooks/usePublicIdActions';

/** The account's User ID on Profile: read-only like EMAIL (lock), in the mono face, with Copy and Share. */
export function PublicIdRow({ publicId }: { publicId: string | null }) {
  const { copy, share, isCopiedShown } = usePublicIdActions(publicId);

  return (
    <View>
      <Text style={styles.label}>USER ID</Text>
      {publicId ? (
        <>
          <View style={styles.box} accessible accessibilityLabel={describeSpokenUserId(publicId)}>
            <Text style={styles.value} numberOfLines={1}>
              {publicId}
            </Text>
            <Icon name="lock" size={16} color={color.chevron} />
          </View>
          <View style={styles.actions}>
            <InlineActionButton label="Copy" icon="copy" accessibilityLabel="Copy your User ID" onPress={copy} />
            <InlineActionButton label="Share" icon="share" accessibilityLabel="Share your User ID" onPress={share} />
          </View>
          <FormMessage text={isCopiedShown ? USER_ID_COPIED_NOTE : null} tone="saved" />
        </>
      ) : (
        <Text style={styles.offline}>Connect to see your User ID.</Text>
      )}
      <Text style={styles.hint}>Your User ID cannot be changed. Share it so a friend can send you points.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginBottom: 8 },
  box: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: radius.field, borderWidth: 1, borderColor: color.fieldBorder, backgroundColor: color.field },
  value: { flex: 1, fontFamily: font.monoStrong, fontSize: 16, letterSpacing: 1, color: color.ink },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  offline: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 20, color: color.inkMuted },
  hint: { fontFamily: font.uiRegular, fontSize: 11.5, lineHeight: 17, color: color.inkMuted, marginTop: 7 },
});
