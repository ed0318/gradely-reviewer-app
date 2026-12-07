import React, { useEffect, useRef } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { useDummyAdCountdown, useDummyAdOpen } from '../hooks/useDummyAd';
import { DummyAdRing } from './DummyAdRing';

// Fixed colours on purpose: this dev-only fake ad stands in for someone else's ad, so it is never themed
// (and it is not in a release build), which is why it keeps its own colours and type.
const NAVY = '#123A63';
const WHITE = '#FFFFFF';
const MUTED = '#9EBEDE';

/**
 * DEV ONLY: the full-screen fake ad, shown while the dummy ad gateway is
 * waiting on it. Mounted on the Earn screen; draws nothing otherwise.
 */
export function DummyAdScreen() {
  const isOpen = useDummyAdOpen();
  // Android's back and the iOS swipe go through the same close as the X (the close-early confirm, or earned once the countdown is done).
  // The countdown lives in the content, so the content hands its close to this box.
  const closeRef = useRef<(() => void) | null>(null);
  return (
    <Modal visible={isOpen} animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={() => closeRef.current?.()}>
      <SafeAreaProvider>{isOpen && <DummyAdContent closeRef={closeRef} />}</SafeAreaProvider>
    </Modal>
  );
}

/** Mounted afresh for every ad, so the countdown always starts from 15. */
function DummyAdContent({ closeRef }: { closeRef: React.MutableRefObject<(() => void) | null> }) {
  const ad = useDummyAdCountdown();
  const { requestClose } = ad;
  useEffect(() => {
    closeRef.current = requestClose;
    return () => {
      closeRef.current = null;
    };
  }, [closeRef, requestClose]);
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.top}>
        <View style={styles.chip}>
          <Text style={styles.chipText}>TEST AD · DEV ONLY</Text>
        </View>
        <Pressable onPress={ad.requestClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close ad" style={styles.close}>
          <Icon name="close" size={24} color={WHITE} />
        </Pressable>
      </View>
      <View style={styles.centre}>
        <DummyAdRing secondsLeft={ad.secondsLeft} />
        <Text style={styles.line}>{ad.isDone ? 'Reward earned' : 'Pretend this is an ad.'}</Text>
        {!ad.isDone && <Text style={styles.muted}>Ad ends in {ad.secondsLeft} s</Text>}
      </View>
      <View style={styles.bottom}>{ad.isDone && (
          <Pressable onPress={ad.requestClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.closeButton}>
            <Text style={styles.closeLabel}>Close</Text>
          </Pressable>
        )}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NAVY, paddingHorizontal: 20 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  chip: { borderWidth: 1, borderColor: WHITE, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { color: WHITE, fontSize: 11, letterSpacing: 1, fontWeight: '700' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  line: { color: WHITE, fontSize: 20, fontWeight: '600', textAlign: 'center' },
  muted: { color: MUTED, fontSize: 14 },
  closeButton: { minHeight: 52, borderRadius: 6, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  closeLabel: { color: NAVY, fontSize: 15, fontWeight: '700' },
  bottom: { minHeight: 76, justifyContent: 'center', paddingBottom: 16 },
});
