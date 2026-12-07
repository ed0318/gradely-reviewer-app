import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '@/components/Icon';
import { DUMMY_AD_SECONDS } from '../hooks/useDummyAd';

const SIZE = 140;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * The countdown ring of the fake ad: a ring that fills once a second (stepped,
 * so reduce motion needs no special case) with the seconds left inside, and a
 * check when it is done. Fixed colours: the fake ad is never themed.
 */
export function DummyAdRing({ secondsLeft }: { secondsLeft: number }) {
  const progress = 1 - secondsLeft / DUMMY_AD_SECONDS;
  return (
    <View style={styles.root}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke="rgba(255,255,255,0.25)" strokeWidth={STROKE} fill="none" />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke="#FFFFFF"
          strokeWidth={STROKE}
          fill="none"
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
          strokeLinecap="round"
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
      {secondsLeft === 0 ? (
        <Icon name="check" size={56} color="#FFFFFF" />
      ) : (
        // Hidden while counting: the ad announces its start and its end, not every second.
        <Text style={styles.number} accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={1.2}>
          {secondsLeft}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: 'Courier', fontSize: 44, fontWeight: '700', color: '#FFFFFF' },
});
