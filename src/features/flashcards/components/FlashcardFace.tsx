import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { AnimatedStyle } from 'react-native-reanimated';
import type { StyleProp, ViewStyle } from 'react-native';
import { Divider } from '@/components/Divider';
import { Icon } from '@/components/Icon';
import type { TopicQuestion } from '@/db/records';
import { color, font } from '@/theme/theme';
import { describeCardAnswer, describeCardType } from '../flashcardDeck';

type Props = {
  question: TopicQuestion;
  side: 'front' | 'back';
  /** The face's turning or fading style from `useFlashcardFlip`. */
  animatedStyle: StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;
  /** The face that is turned away takes no touches. */
  isShowing: boolean;
};

/** One side of a card. Long text scrolls inside it; the hint stays put at the bottom of the front. */
export function FlashcardFace({ question, side, animatedStyle, isShowing }: Props) {
  const isFront = side === 'front';
  return (
    <Animated.View style={[styles.face, animatedStyle]} pointerEvents={isShowing ? 'auto' : 'none'}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} nestedScrollEnabled>
        {isFront ? (
          <>
            <Text style={styles.eyebrow}>{describeCardType(question.type).label}</Text>
            <Text style={styles.question}>{question.question}</Text>
          </>
        ) : (
          <>
            <Text style={styles.recap} numberOfLines={3}>
              {question.question}
            </Text>
            <Divider />
            <Text style={styles.eyebrow}>ANSWER</Text>
            <Text style={[styles.answer, question.type === 'identification' && styles.mono]}>{describeCardAnswer(question)}</Text>
          </>
        )}
      </ScrollView>
      {isFront && (
        <View style={styles.hint}>
          <Icon name="refresh" size={14} color={color.inkMuted} />
          <Text style={styles.hintText}>Tap to flip</Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  face: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backfaceVisibility: 'hidden', backgroundColor: color.surface },
  content: { flexGrow: 1, padding: 20, gap: 12 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
  question: { fontFamily: font.title, fontSize: 20, lineHeight: 28, color: color.ink },
  recap: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 18, color: color.inkMuted },
  answer: { fontFamily: font.rowTitle, fontSize: 18, lineHeight: 26, color: color.ink },
  mono: { fontFamily: font.mono },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, paddingHorizontal: 20, paddingBottom: 16, paddingTop: 4 },
  hintText: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
