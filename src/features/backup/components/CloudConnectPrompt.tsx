import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';
import { describeCloudOffer } from '../backupCopy';
import { IS_IPHONE } from '../cloudPlatform';

type Props = { isBusy: boolean; isDisabled: boolean; onConnect: () => void };

/** The cloud card before it is on: what it does, and the button that turns it on. */
export function CloudConnectPrompt({ isBusy, isDisabled, onConnect }: Props) {
  const label = IS_IPHONE ? 'Save backups to iCloud Drive' : 'Connect Google Drive';
  return (
    <>
      <Text style={styles.offer}>{describeCloudOffer(IS_IPHONE)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: isBusy, disabled: isDisabled }} style={styles.connect} disabled={isDisabled} onPress={onConnect}>
        {isBusy ? (
          <ActivityIndicator size="small" color={color.primary} />
        ) : (
          <>
            <Icon name="backup" size={17} color={color.primary} />
            <Text style={styles.connectLabel}>{label}</Text>
          </>
        )}
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  offer: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.inkMuted },
  connect: { height: 44, marginTop: 12, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  connectLabel: { fontFamily: font.eyebrow, fontSize: 13.5, color: color.primary },
});
