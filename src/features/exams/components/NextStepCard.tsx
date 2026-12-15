import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { SeasonCorner, CORNER_KEEPOUT } from '@/components/season/SeasonCorner';
import type { HomeNextStep } from '@/features/account/pickHomeNextStep';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { SEASON_ART } from '@/theme/seasonArt';
import { color, font, radius } from '@/theme/theme';
import { describeNextStep } from '../homeNextStepText';

type Props = { step: HomeNextStep; onOpenNewTopic: () => void; style?: ViewStyle };

/** Where a tap on the card goes. Making the first topic opens Home's own dialog, so that one is handed in. */
function openNextStep(step: HomeNextStep, onOpenNewTopic: () => void): void {
  switch (step.kind) {
    case 'exam':
      router.push({ pathname: '/exam/[id]/take', params: { id: step.upNext.attemptId } });
      return;
    case 'firstTopic':
      onOpenNewTopic();
      return;
    case 'addQuestions':
      router.push({ pathname: '/topic/[id]', params: { id: step.topicId } });
      return;
    case 'newExam':
      router.push({ pathname: '/exam/new', params: { topicId: step.topicId } });
  }
}

/**
 * Home's one next step, in the clay card Up next had: an exam to continue or start, a first topic, questions to add,
 * or a new exam from the newest topic with questions. The whole card is the button.
 */
export function NextStepCard({ step, onOpenNewTopic, style }: Props) {
  const isLargeText = useIsLargeText();
  const words = describeNextStep(step);
  const lead = (
    <>
      <Icon name={words.icon} size={18} color={color.clay} />
      <View style={styles.words}>
        {/* No line cap at large text: the title ends in the item count, which a cap would cut off. */}
        <Text style={styles.eyebrow}>{words.eyebrow}</Text>
        <Text style={styles.title} numberOfLines={isLargeText ? undefined : 2}>
          {words.title}
        </Text>
      </View>
    </>
  );
  return (
    <Pressable
      onPress={() => openNextStep(step, onOpenNewTopic)}
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.root, isLargeText && styles.rootStacked, PRESS_CLIP, SEASON_ART && styles.rootBesideCorner, IOS && pressed && IOS_DIM, style]}
      accessibilityRole="button"
      accessibilityLabel={words.accessibilityLabel}
    >
      <SeasonCorner />
      {/* At large text the icon and words sit on top and the button takes the line under them (as Up next did). */}
      {isLargeText ? <View style={styles.head}>{lead}</View> : lead}
      <View style={[styles.button, isLargeText && styles.buttonFull]}>
        <Text style={styles.buttonLabel} numberOfLines={1} maxFontSizeMultiplier={2}>
          {words.button}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, paddingHorizontal: 16, borderRadius: radius.card, backgroundColor: color.clayTint },
  rootStacked: { flexDirection: 'column', alignItems: 'stretch' },
  rootBesideCorner: { paddingRight: CORNER_KEEPOUT.right },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { flex: 1, minWidth: 0, gap: 2 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.9, color: color.clay },
  title: { fontFamily: font.rowTitle, fontSize: 14, color: color.ink },
  button: { flexShrink: 0, minHeight: 44, paddingHorizontal: 16, borderRadius: radius.field, backgroundColor: color.primary, alignItems: 'center', justifyContent: 'center' },
  buttonFull: { alignSelf: 'stretch' },
  buttonLabel: { fontFamily: font.eyebrow, fontSize: 14.5, color: color.onPrimary },
});
