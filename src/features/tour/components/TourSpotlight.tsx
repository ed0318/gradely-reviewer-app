import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { isTargetOnScreen } from '../isTargetOnScreen';
import { dispatchTour, useTargetRect, type Rect } from '../store';
import { TOUR_LENGTH, TOUR_STEPS, type TourStep } from '../steps';
import { BUBBLE_SIDE, tourStyles as styles } from '../tourStyles';
import { TourOutlineButton } from './TourOutlineButton';

/** How long Show me waits for its button before going back to the card. */
const FIND_TIMEOUT_MS = 2000;
const PAD = 6;
const RADIUS = 10;

/** A rounded rectangle as an SVG sub-path, drawn the other way round so even-odd cuts it out. */
function roundedRect({ x, y, width: w, height: h }: Rect, r: number) {
  return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
}

/** Show me: the screen dimmed but for the button to tap, with a bubble saying what to tap. */
export function TourSpotlight({ step }: { step: TourStep }) {
  const measured = useTargetRect(step.target);
  const { width, height } = useWindowDimensions();
  // A button outside the window counts as missing, the same as one that never reported.
  const rect = measured && isTargetOnScreen(measured, { width, height }) ? measured : null;

  // A button that never turns up (a screen that hides it, or one scrolled out of view) sends the person back to the card rather than leaving the screen dim.
  useEffect(() => {
    if (rect) return;
    const timer = setTimeout(() => dispatchTour({ type: 'expand' }), FIND_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [rect]);

  if (!rect) return null;
  const hole: Rect = { x: rect.x - PAD, y: rect.y - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 };
  const back = () => dispatchTour({ type: 'expand' });
  // Below the button when there is room for the bubble, otherwise above it.
  const isBelow = hole.y + hole.height + 180 < height;
  const arrowX = Math.min(Math.max(hole.x + hole.width / 2, 40), width - 40);

  return (
    <Animated.View entering={FadeIn.duration(160)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path fillRule="evenodd" fill="rgba(23, 34, 51, 0.6)" d={`M0 0H${width}V${height}H0Z ${roundedRect(hole, RADIUS)}`} />
      </Svg>
      {/* Four panes around the hole take every touch but the button's. A tap on them goes back to the card. */}
      <Pressable style={[styles.blocker, { left: 0, top: 0, width, height: Math.max(0, hole.y) }]} onPress={back} accessible={false} />
      <Pressable
        style={[styles.blocker, { left: 0, top: hole.y + hole.height, width, height: Math.max(0, height - hole.y - hole.height) }]}
        onPress={back}
        accessible={false}
      />
      <Pressable style={[styles.blocker, { left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.height }]} onPress={back} accessible={false} />
      <Pressable
        style={[styles.blocker, { left: hole.x + hole.width, top: hole.y, width: Math.max(0, width - hole.x - hole.width), height: hole.height }]}
        onPress={back}
        accessible={false}
      />
      <View pointerEvents="none" style={[styles.ring, { left: hole.x - 3, top: hole.y - 3, width: hole.width + 6, height: hole.height + 6, borderRadius: RADIUS + 3 }]} />
      {step.hint && (
        <View style={[styles.bubbleWrap, isBelow ? { top: hole.y + hole.height + 14 } : { bottom: height - hole.y + 14 }]} pointerEvents="box-none">
          <View style={[styles.arrow, isBelow ? styles.arrowUp : styles.arrowDown, { left: arrowX - 10 - BUBBLE_SIDE }]} />
          <View style={styles.bubble}>
            <View style={styles.headerRow}>
              <Text style={styles.eyebrow}>{`STEP ${TOUR_STEPS.indexOf(step) + 1} OF ${TOUR_LENGTH} · ${step.title.toUpperCase()}`}</Text>
            </View>
            <Text style={styles.bubbleTitle}>{step.hint.title}</Text>
            <Text style={styles.why}>{step.hint.body}</Text>
            <View style={styles.bubbleButtons}>
              <TourOutlineButton label="Back" onPress={back} />
              <TourOutlineButton label="Next" onPress={() => dispatchTour({ type: 'next' })} />
            </View>
          </View>
        </View>
      )}
    </Animated.View>
  );
}
