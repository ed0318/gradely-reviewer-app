import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/Row';
import { color } from '@/theme/theme';
import { describeProgressStrip, type ProgressStripInput } from '../homeProgressStripText';

const openProgress = () => router.navigate('/(tabs)/progress');

/** Home's two-line strip under the Next step card: today's items and the last score (or the streak). One tap opens Progress. */
export function HomeProgressStrip({ input, style }: { input: ProgressStripInput; style?: ViewStyle }) {
  const words = describeProgressStrip(input);
  return (
    <Card style={style}>
      <Row
        title={words.title}
        subtitle={words.subtitle ?? undefined}
        leading={
          <View style={styles.tile}>
            <Icon name="progress" size={22} color={color.primary} />
          </View>
        }
        showChevron
        onPress={openProgress}
        accessibilityLabel={`${words.accessibilityLabel} Opens the Progress tab.`}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
});
