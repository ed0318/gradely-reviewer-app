import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { dispatchTour } from '../store';
import { tourStyles as styles } from '../tourStyles';

/** After the last step: a check, one line, Done. No list of extras: the Reviewer has no videos or screens to point at. */
export function TourFinishedCard() {
  return (
    <>
      <View style={styles.finishedTop}>
        <View style={styles.badge}>
          <Icon name="check" size={26} color={color.primary} />
        </View>
        <Text style={styles.welcomeTitle} accessibilityRole="header">
          You are ready
        </Text>
        <Text style={styles.welcomeBody}>That was all 8 steps. Settings → Take the tour shows them again.</Text>
      </View>
      <View style={styles.buttons}>
        <Pressable style={({ pressed }) => [styles.primary, styles.grow, pressed && styles.pressed]} onPress={() => dispatchTour({ type: 'finish' })} accessibilityRole="button">
          <Text style={styles.primaryLabel}>Done</Text>
        </Pressable>
      </View>
    </>
  );
}
