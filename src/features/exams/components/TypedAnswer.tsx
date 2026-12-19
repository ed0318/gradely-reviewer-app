import React from 'react';
import { TextInput } from 'react-native';
import { color } from '@/theme/theme';
import { readingStyle } from '../examReadingStyle';

/** Identification (one line) and essay (many): typed, and saved as it is typed. */
export function TypedAnswer({ value, isEssay, onChangeText }: { value: string; isEssay: boolean; onChangeText: (text: string) => void }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      multiline={isEssay}
      placeholder={isEssay ? 'Write your answer' : 'Type your answer'}
      placeholderTextColor={color.inkMuted}
      accessibilityLabel={isEssay ? 'Your essay answer' : 'Your answer'}
      autoCapitalize={isEssay ? 'sentences' : 'none'}
      autoCorrect={isEssay}
      spellCheck={isEssay}
      autoComplete="off"
      returnKeyType={isEssay ? 'default' : 'done'}
      textAlignVertical={isEssay ? 'top' : 'center'}
      style={[readingStyle.typed, isEssay && readingStyle.essay]}
    />
  );
}
