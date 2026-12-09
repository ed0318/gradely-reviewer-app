import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import type { IconName } from './Icon';
import { Card } from './Card';
import { EmptyState } from './EmptyState';

/**
 * What a Home section shows while it has nothing to list: one small card with the
 * section's icon, a title and a muted line. It reads as one element to a screen
 * reader ("No exams yet. Start an exam above and it shows up here.") and has no button,
 * because the New exam / New topic tile sits right above it.
 */
export function HomeSectionEmpty({ icon, title, body, style }: { icon: IconName; title: string; body: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Card style={style}>
      <View accessible accessibilityLabel={`${title}. ${body}`}>
        <EmptyState inline icon={icon} title={title} subtitle={body} />
      </View>
    </Card>
  );
}
