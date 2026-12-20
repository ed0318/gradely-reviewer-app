import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { AttemptChoice } from '@/db/records';
import { readingStyle } from '../examReadingStyle';

const LETTERS = 'ABCDEF';

/** Multiple choice: tap an option. The answer is its place in the shown list. */
export function ChoiceAnswer({ choices, selected, onChoose }: { choices: AttemptChoice[]; selected: string | null; onChoose: (value: string) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Choices" style={readingStyle.options}>
      {choices.map((choice, index) => {
        const isOn = selected === String(index);
        return (
          <Pressable
            key={`${index}:${choice.choiceText}`}
            onPress={() => onChoose(String(index))}
            accessibilityRole="radio"
            accessibilityState={{ checked: isOn }}
            accessibilityLabel={`${LETTERS[index]}. ${choice.choiceText}`}
            style={[readingStyle.option, isOn && readingStyle.optionOn]}
          >
            {/* The picked one has a thicker navy edge, a tint and a filled letter, so it is not told by colour alone. */}
            <View style={[readingStyle.badge, isOn && readingStyle.badgeOn]}>
              <Text maxFontSizeMultiplier={1.3} style={[readingStyle.letter, isOn && readingStyle.letterOn]}>{LETTERS[index]}</Text>
            </View>
            <Text style={readingStyle.optionText}>{choice.choiceText}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
