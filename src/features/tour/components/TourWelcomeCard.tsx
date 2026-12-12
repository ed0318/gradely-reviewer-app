import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { AppIconTile } from '@/components/AppIconTile';
import { TOUR_LENGTH } from '../steps';
import { dispatchTour } from '../store';
import { tourStyles as styles } from '../tourStyles';

/** The first card after setup: Start tour or Skip tour. Modal: nothing under it is touched until the person chooses. */
export function TourWelcomeCard({ firstName }: { firstName: string }) {
  const name = firstName.trim();
  return (
    <Animated.View entering={FadeIn.duration(180)} style={styles.backdrop} accessibilityViewIsModal>
      <View style={styles.welcome}>
        {/* The navy tile the splash and the sign-in show, so the tour opens under the same mark. */}
        <AppIconTile size={56} />
        {!!name && <Text style={styles.eyebrowCentered}>{`WELCOME, ${name.toUpperCase()}`}</Text>}
        <Text style={styles.welcomeTitle} accessibilityRole="header">
          A quick tour of Reviewer
        </Text>
        <Text style={styles.welcomeBody}>{`${TOUR_LENGTH} short steps. You do each one for real, on your own screens. You can stop any time.`}</Text>
        <Pressable
          style={({ pressed }) => [styles.primary, styles.primaryWide, pressed && styles.pressed]}
          onPress={() => dispatchTour({ type: 'begin' })}
          accessibilityRole="button"
        >
          <Text style={styles.primaryLabel}>Start tour</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.textButton, pressed && styles.pressed]}
          onPress={() => dispatchTour({ type: 'skip' })}
          accessibilityRole="button"
          accessibilityHint="You can take it later from Settings."
        >
          <Text style={styles.textButtonLabel}>Skip tour</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}
