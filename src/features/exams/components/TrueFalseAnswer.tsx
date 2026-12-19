import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { readingStyle } from '../examReadingStyle';

/** True or false: two big buttons. The answer is 'true' or 'false'. The picked one also shows a tick, so it is a shape as well as a colour. */
export function TrueFalseAnswer({ selected, onChoose }: { selected: string | null; onChoose: (value: string) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="True or false" style={readingStyle.trueFalseRow}>
      {(['true', 'false'] as const).map((value) => {
        const isOn = selected === value;
        return (
          <Pressable key={value} onPress={() => onChoose(value)} accessibilityRole="radio" accessibilityState={{ checked: isOn }} style={[readingStyle.trueFalse, isOn && readingStyle.trueFalseOn]}>
            {isOn ? <Icon name="check" size={20} color={color.primary} /> : null}
            <Text style={[readingStyle.trueFalseLabel, isOn && readingStyle.trueFalseLabelOn]}>{value === 'true' ? 'True' : 'False'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
