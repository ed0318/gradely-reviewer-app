import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE_ON_PRIMARY } from '@/theme/press';
import type { LinkProvider, SignInLink } from '@/api/signInLinks';
import { LINK_COPY, PROVIDER_NAME, linkA11y, linkedA11y, notLinkedA11y } from '@/features/profile/signInLinkCopy';

type Props = {
  provider: LinkProvider;
  /** Present when this provider is already linked to the account. */
  link: SignInLink | undefined;
  /** This row's link is running. */
  linking: boolean;
  /** Some link is running, so no other can start. */
  locked: boolean;
  onLink: (provider: LinkProvider) => void;
};

/** One provider: its name, whether it is linked (and the address it gave), and the button to link it. */
export function ConnectedSignInRow({ provider, link, linking, locked, onLink }: Props) {
  const name = PROVIDER_NAME[provider];
  return (
    <View style={styles.row}>
      <View
        style={styles.text}
        accessible
        accessibilityLabel={link ? linkedA11y(provider, link.email) : notLinkedA11y(provider)}
      >
        <Text style={styles.name}>{name}</Text>
        {(link ? link.email : LINK_COPY.notLinked) !== null && (
          <Text style={styles.sub} numberOfLines={1}>
            {link ? link.email : LINK_COPY.notLinked}
          </Text>
        )}
      </View>
      {link ? (
        <View style={styles.linked}>
          <Icon name="check" size={16} color={color.ok} />
          <Text style={styles.linkedLabel}>{LINK_COPY.linked}</Text>
        </View>
      ) : (
        <Pressable
          android_ripple={RIPPLE_ON_PRIMARY}
          style={({ pressed }) => [styles.button, locked && !linking && styles.waiting, PRESS_CLIP, IOS && pressed && IOS_DIM]}
          disabled={locked}
          hitSlop={4}
          onPress={() => onLink(provider)}
          accessibilityRole="button"
          accessibilityLabel={linkA11y(provider)}
          accessibilityState={{ disabled: locked, busy: linking }}
        >
          <Text style={styles.buttonLabel}>{linking ? LINK_COPY.linking : LINK_COPY.link}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 64 },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.rowTitle, fontSize: 15, color: color.ink },
  sub: { fontFamily: font.rowSubtitle, fontSize: 12, color: color.inkMuted, marginTop: 3 },
  linked: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkedLabel: { fontFamily: font.ui, fontSize: 13, color: color.ok },
  button: {
    minHeight: 44,
    minWidth: 84,
    paddingHorizontal: 16,
    borderRadius: radius.field,
    backgroundColor: color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waiting: { opacity: 0.45 },
  buttonLabel: { fontFamily: font.eyebrow, fontSize: 13.5, color: color.onPrimary },
});
