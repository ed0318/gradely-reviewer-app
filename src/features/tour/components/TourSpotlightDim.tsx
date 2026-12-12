import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Rect } from '../store';
import { tourStyles as styles } from '../tourStyles';

const RADIUS = 10;
const DIM = 'rgba(23, 34, 51, 0.6)';

/** A rounded rectangle as an SVG sub-path, drawn the other way round so even-odd cuts it out. */
function roundedRect({ x, y, width: w, height: h }: Rect, r: number) {
  return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
}

/**
 * The screen dimmed but for the hole. Four panes around the hole take every touch but the control's: the tap
 * inside it passes through to the real control. A tap on a pane goes back to the card. With no hole (the control
 * is still being found) it only dims, and takes no touch.
 */
export function TourSpotlightDim({ hole, onBack }: { hole: Rect | null; onBack: () => void }) {
  const { width, height } = useWindowDimensions();
  const path = hole ? `M0 0H${width}V${height}H0Z ${roundedRect(hole, RADIUS)}` : `M0 0H${width}V${height}H0Z`;
  return (
    <>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path fillRule="evenodd" fill={DIM} d={path} />
      </Svg>
      {hole && (
        <>
          <Pressable style={[styles.blocker, { left: 0, top: 0, width, height: Math.max(0, hole.y) }]} onPress={onBack} accessible={false} />
          <Pressable
            style={[styles.blocker, { left: 0, top: hole.y + hole.height, width, height: Math.max(0, height - hole.y - hole.height) }]}
            onPress={onBack}
            accessible={false}
          />
          <Pressable style={[styles.blocker, { left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.height }]} onPress={onBack} accessible={false} />
          <Pressable
            style={[styles.blocker, { left: hole.x + hole.width, top: hole.y, width: Math.max(0, width - hole.x - hole.width), height: hole.height }]}
            onPress={onBack}
            accessible={false}
          />
          <View
            pointerEvents="none"
            style={[styles.ring, { left: hole.x - 3, top: hole.y - 3, width: hole.width + 6, height: hole.height + 6, borderRadius: RADIUS + 3 }]}
          />
        </>
      )}
    </>
  );
}
