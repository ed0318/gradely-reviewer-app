import React, { memo, useCallback } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, RIPPLE } from '@/theme/press';
import { color, font } from '@/theme/theme';

type Props = { topicId: string; topicTitle: string };

/** "Study this topic": a quiet link from a weak spot to that topic's flashcards, so the next step is one tap away. */
export const StudyTopicLink = memo(function StudyTopicLink({ topicId, topicTitle }: Props) {
  const open = useCallback(() => router.push({ pathname: '/topic/[id]/flashcards', params: { id: topicId } }), [topicId]);
  return (
    <Pressable
      onPress={open}
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.link, IOS && pressed && IOS_DIM]}
      accessibilityRole="link"
      accessibilityLabel={`Study ${topicTitle} with flashcards`}
    >
      <Icon name="gallery" size={16} color={color.primary} />
      <Text style={styles.label}>Study this topic</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 12, paddingHorizontal: 6 },
  label: { fontFamily: font.eyebrow, fontSize: 13, color: color.primary },
});
