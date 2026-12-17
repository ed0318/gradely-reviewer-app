import React, { forwardRef, useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomSheet, { BottomSheetBackdrop, BottomSheetView } from '@gorhom/bottom-sheet';
import { color, radius } from '@/theme/theme';
import { SHEET_MAX, useLayout } from '@/layout/useLayout';

export type SheetHandle = { expand: () => void; close: () => void };

/**
 * Android's back closes an open sheet, and does nothing else.
 *
 * gorhom's sheet does not listen for back at all, so the press went straight
 * to the navigator: on the marking screen it left the screen with a score
 * half typed, and on a tab it switched to Today with the sheet still open
 * behind it. The latest listener runs first, so while a sheet is open this
 * one is ahead of the navigator's.
 */
export function useBackToClose(open: boolean, close: () => void) {
  const closeSheet = useEffectEvent(close);
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeSheet();
      return true;
    });
    return () => sub.remove();
  }, [open]);
}

type SheetBaseProps = {
  /** Told when the sheet opens and closes, however it was closed (drag, back, code). */
  onOpenChange?: (open: boolean) => void;
};

/**
 * `isScrollable`: the content is one gorhom scrollable (BottomSheetScrollView), handed over as the only child.
 * Leave it off and the content is wrapped in a BottomSheetView, as for every other sheet.
 *
 * A scrollable inside that wrapper breaks the sheet's height. Both report a content height
 * for the dynamic sizing, and the scrollable reports only its own rows: the sheet comes out
 * as tall as the rows alone, not the rows plus the title above them, so its bottom edge falls
 * below the window and the last rows can never be scrolled into view. As the direct child,
 * the scrollable is the one thing measured, so everything above the rows goes inside it.
 * The wrapper also registers itself as the sheet's scrollable after the inner one does
 * (a parent's effect runs after its child's), so the sheet took the rows for a plain view
 * and never handed a drag over to them: the list would not scroll at all.
 * The bottom safe-area inset is then the scrollable's to pad for (see `useSafeAreaInsets`).
 */
type Props = SheetBaseProps &
  (
    | { isScrollable: true; children: React.ReactElement }
    | { isScrollable?: false; children: React.ReactNode }
  );

/**
 * Shared bottom-sheet chrome: backdrop, rounded sheet surface, drag handle. Feature sheets compose this and keep their own content/state.
 *
 * The sheet is exactly as tall as what is in it, and that is its only height.
 * It used to take a percentage as well, and gorhom's dynamic sizing (on by
 * default) added the content's height beside it: two resting places. A drag
 * could leave the score sheet at 62% of the window with Save and "Save and
 * next" below the bottom edge — the buttons the whole sheet is for.
 */
export const Sheet = forwardRef<SheetHandle, Props>(({ children, onOpenChange, isScrollable = false }, ref) => {
  const sheetRef = useRef<BottomSheet>(null);
  const { sheetInset, height } = useLayout();
  // A sheet reaches the bottom of the window: on Android that is under the navigation bar, on an iPhone with a home
  // bar it is under the indicator. Both are padded for here, so the last button of any sheet clears them.
  const { top, bottom } = useSafeAreaInsets();
  // The backdrop is mounted only while the sheet is, never at rest.
  // BottomSheetBackdrop renders at StyleSheet.absoluteFill over the whole screen
  // even at index -1, and starts with pointerEvents 'auto'. It only flips to
  // 'none' via a runOnJS hop guarded by an isMounted ref that a useEffect sets —
  // if that hop lands first the update is dropped, and the reaction never fires
  // again because the index never changes while the sheet stays closed. iOS hides
  // the damage because UIKit skips hit-testing views at alpha 0; Android happily
  // dispatches touches to a fully transparent view, so the closed backdrop ate
  // every tap and scroll on the whole screen.
  const [sheetOpen, setSheetOpen] = useState(false);
  const tellOpenChange = useEffectEvent((open: boolean) => onOpenChange?.(open));
  useEffect(() => {
    tellOpenChange(sheetOpen);
  }, [sheetOpen]);

  // Drop the backdrop on the caller's intent rather than on `onChange`. That
  // callback is the sheet telling us it has settled, and the comment above is
  // about updates from inside this library going missing — a backdrop whose
  // unmount depends on one is a backdrop that can outlive its sheet.
  const close = () => {
    setSheetOpen(false);
    sheetRef.current?.close();
  };
  useBackToClose(sheetOpen, close);

  useImperativeHandle(ref, () => ({
    expand: () => {
      setSheetOpen(true);
      sheetRef.current?.expand();
    },
    close,
  }));

  const backdrop = useMemo(
    () =>
      function Backdrop(props: any) {
        return <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />;
      },
    [],
  );

  // iOS: while open, VoiceOver stays inside this view and skips the screen behind it. The view is the same box the sheet's
  // own container already fills (absolute, touches pass through), so layout is unchanged. TalkBack has no such flag; on
  // Android the sheet is reached after the screen's content, and Back closes it (useBackToClose).
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" accessibilityViewIsModal={sheetOpen}>
      <BottomSheet
        ref={sheetRef}
        index={-1}
        enableDynamicSizing
        // Never taller than the window below the status bar.
        maxDynamicContentSize={height - top}
        enablePanDownToClose
        // gorhom makes the whole sheet one "adjustable" element by default, which hides every row and button inside it from
        // VoiceOver and TalkBack. While open it is off, so the content is reached one element at a time, like any screen;
        // closed (parked below the window) it stays one element, so its rows are not reachable offscreen.
        accessible={sheetOpen ? false : undefined}
        // Held to a centred width on a tablet; on a phone the inset is zero.
        style={{ marginHorizontal: sheetInset(SHEET_MAX) }}
        backgroundStyle={styles.sheetBg}
        handleIndicatorStyle={styles.handle}
        backdropComponent={sheetOpen ? backdrop : undefined}
        onChange={(i) => setSheetOpen(i >= 0)}
      >
        {/* No flex here: a dynamically sized sheet measures its content, and a
            flexed view has no height of its own to measure. */}
        {isScrollable ? children : <BottomSheetView style={{ paddingBottom: bottom }}>{children}</BottomSheetView>}
      </BottomSheet>
    </View>
  );
});

const styles = StyleSheet.create({
  sheetBg: { backgroundColor: color.sheet, borderRadius: radius.sheet, borderWidth: 1, borderColor: color.line },
  handle: { backgroundColor: color.overlayDivider, width: 38 },
});

Sheet.displayName = 'Sheet';
