import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { NoticeModal } from '@/components/NoticeModal';
import { color, font, radius, space } from '@/theme/theme';
import { isApiConfigured } from '@/api/auth';
import { LINK_COPY } from '@/features/profile/signInLinkCopy';
import { useConnectedSignIns } from '@/features/profile/useConnectedSignIns';
import { ConnectedSignInRow } from './ConnectedSignInRow';
import { useMoveSignInAlert } from './useMoveSignInAlert';

/** Settings → Teacher profile → Connected sign-ins: link Apple and Google to the open account. */
export function ConnectedSignIns() {
  const { state, retry, link, confirmMove, cancelMove, dismissDialog } = useConnectedSignIns();
  useMoveSignInAlert(state.move, confirmMove, cancelMove);

  if (!isApiConfigured) return null;

  const retryable = state.status === 'offline' || state.status === 'error';
  const message =
    state.status === 'offline' ? LINK_COPY.offline : state.status === 'error' ? LINK_COPY.loadError : LINK_COPY.loading;

  return (
    <View>
      <Text style={styles.eyebrow}>{LINK_COPY.eyebrow}</Text>
      <Text style={styles.intro}>{LINK_COPY.intro}</Text>
      {state.status === 'ready' ? (
        <Card style={styles.card}>
          {(['apple', 'google'] as const).map((provider, index) => (
            <View key={provider}>
              {index > 0 && <Divider />}
              <ConnectedSignInRow
                provider={provider}
                link={state.links.find((l) => l.provider === provider)}
                linking={state.linking === provider}
                locked={state.linking !== null}
                onLink={link}
              />
            </View>
          ))}
        </Card>
      ) : (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <Text style={styles.statusText}>{message}</Text>
          {retryable && (
            <Pressable onPress={retry} hitSlop={8} style={styles.retry} accessibilityRole="button">
              <Text style={styles.retryLabel}>{LINK_COPY.retry}</Text>
            </Pressable>
          )}
        </View>
      )}
      {state.note && (
        <Text
          style={[styles.note, state.note.tone === 'error' && styles.noteError]}
          accessibilityLiveRegion="polite"
          accessibilityRole={state.note.tone === 'error' ? 'alert' : undefined}
        >
          {state.note.text}
        </Text>
      )}
      <NoticeModal
        visible={state.dialog !== null}
        icon="error"
        tone="danger"
        title={state.dialog?.title ?? ''}
        body={state.dialog?.body ?? ''}
        actionLabel={LINK_COPY.close}
        onAction={dismissDialog}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginTop: space.section },
  intro: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 19, color: color.inkMuted, marginTop: 8, marginBottom: 10 },
  card: { paddingVertical: 0 },
  status: { backgroundColor: color.rule, borderRadius: radius.card, padding: 14, gap: 6 },
  statusText: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 19, color: color.inkMuted },
  retry: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  retryLabel: { fontFamily: font.ui, fontSize: 13, color: color.primary },
  note: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 19, color: color.ok, marginTop: 10 },
  noteError: { color: color.dangerInk },
});
