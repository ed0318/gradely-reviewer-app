import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions } from 'react-native';
import type { AccessibilityActionEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Card } from '@/components/Card';
import type { TopicQuestion } from '@/db/records';
import { color, font, radius } from '@/theme/theme';
import { describeCardAnswer, describeCardType } from '../flashcardDeck';
import { useFlashcardFlip } from '../hooks/useFlashcardFlip';
import { useFlashcardGesture } from '../hooks/useFlashcardGesture';
import { useFocusOnMount } from '../hooks/useFocusOnMount';
import { FlashcardFace } from './FlashcardFace';

const DECK_MAX_WIDTH = 560;
const ACTIONS = [
  { name: 'known', label: 'Knew it' },
  { name: 'learning', label: 'Still learning' },
];

type Props = {
  question: TopicQuestion;
  /** 1-based place in the deck. */
  position: number;
  total: number;
  onMark: (questionId: string, isKnown: boolean) => void;
};

/**
 * One flash card. Tap flips it; a swipe right or left marks it. Mount it with `key={question.id}`,
 * so each card starts face up and still. The card is one button for a screen reader, with both
 * marks as actions, so a swipe is never required.
 */
export function FlashcardCard({ question, position, total, onMark }: Props) {
  const isReducedMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const markThis = useCallback((isKnown: boolean) => onMark(question.id, isKnown), [onMark, question.id]);
  const { swipe, cardStyle, knownLabelStyle, learningLabelStyle } = useFlashcardGesture({
    width: Math.min(windowWidth, DECK_MAX_WIDTH),
    isReducedMotion,
    onSwipe: markThis,
  });
  const { isFlipped, flip, frontStyle, backStyle } = useFlashcardFlip(isReducedMotion);
  const focusRef = useFocusOnMount();

  const onAction = useCallback((event: AccessibilityActionEvent) => markThis(event.nativeEvent.actionName === 'known'), [markThis]);
  const label = isFlipped
    ? `Answer: ${describeCardAnswer(question)}. Double tap to show the question.`
    : `Question ${position} of ${total}, ${describeCardType(question.type).spoken}: ${question.question}. Double tap to show the answer.`;

  return (
    <GestureDetector gesture={swipe}>
      <Animated.View style={[styles.slot, cardStyle]}>
        <Pressable
          ref={focusRef}
          onPress={flip}
          style={styles.slot}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityActions={ACTIONS}
          onAccessibilityAction={onAction}
        >
          <Card style={styles.card}>
            <FlashcardFace question={question} side="front" animatedStyle={frontStyle} isShowing={!isFlipped} />
            <FlashcardFace question={question} side="back" animatedStyle={backStyle} isShowing={isFlipped} />
          </Card>
          <Animated.View pointerEvents="none" style={[styles.tag, styles.tagKnown, knownLabelStyle]}>
            <Text style={[styles.tagText, { color: color.ok }]}>Knew it</Text>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.tag, styles.tagLearning, learningLabelStyle]}>
            <Text style={[styles.tagText, { color: color.rust }]}>Still learning</Text>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, minHeight: 280 },
  card: { flex: 1 },
  tag: { position: 'absolute', top: 14, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.field, borderWidth: 1, backgroundColor: color.surface },
  tagKnown: { right: 14, borderColor: color.ok },
  tagLearning: { left: 14, borderColor: color.rust },
  tagText: { fontFamily: font.eyebrow, fontSize: 12.5 },
});
