import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { ADD_QUESTIONS_HINT, describeAddQuestionsLabel } from '../addQuestionsLabel';
import { NO_QUESTIONS_MESSAGE } from '../examDraft';

/**
 * New exam, a topic with no questions: the message, and the one live primary action, Add questions. It replaces this
 * screen with the topic, so Back from the topic returns to where New exam was opened, not to a form that cannot be sent.
 */
export function EmptyExamTopicNotice({ topicId, topicTitle }: { topicId: string; topicTitle: string }) {
  return (
    <View style={styles.root}>
      <FormMessage text={NO_QUESTIONS_MESSAGE} />
      <Button
        label={describeAddQuestionsLabel(topicTitle)}
        accessibilityLabel={`Add questions to ${topicTitle}`}
        accessibilityHint={ADD_QUESTIONS_HINT}
        leading={<Icon name="add" size={18} color={color.onPrimary} />}
        onPress={() => router.replace({ pathname: '/topic/[id]', params: { id: topicId } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { gap: 12 } });
