import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router, type Href } from 'expo-router';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';

/** "Go to Topics": an ordinary link to the screen a step is about. Back returns to the guide. */
export function GuideGoLink({ label, href }: { label: string; href: Href }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
      accessibilityRole="link"
      onPress={() => router.navigate(href)}
    >
      <Text style={styles.label}>{label}</Text>
      <Icon name="arrowForward" size={15} color={color.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 44 pt to touch; the negative margins keep the card's spacing as gradely-app's 4 pt padding left it.
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44, marginTop: -4, marginBottom: -6 },
  label: { fontFamily: font.rowTitle, fontSize: 13, color: color.primary },
});
