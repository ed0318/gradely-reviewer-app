import React, { useRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { dispatchTour } from '../store';
import { TOUR_STEPS, type TourProgress } from '../steps';
import { tourStyles as styles } from '../tourStyles';
import { TourCardHeader } from './TourCardHeader';

/** A row's usual height: the list opens with the current step about one row from the top, so twelve rows never hide where you are. */
const ROW_HEIGHT = 48;

/** Every step, to jump to one. A row reads "Step 3, New exam and points, done, current step". */
export function TourStepList({ current, progress, onClose }: { current: number; progress: TourProgress | null; onClose: () => void }) {
  const scrollRef = useRef<ScrollView>(null);
  return (
    <>
      <TourCardHeader label="ALL STEPS" isListOpen onClose={onClose} />
      <ScrollView ref={scrollRef} style={styles.scroll} bounces={false}>
        {TOUR_STEPS.map((step, index) => {
          const isDone = !!(step.done && progress && step.done(progress));
          const isHere = index === current;
          return (
            <Pressable
              key={step.title}
              onLayout={isHere ? (event) => scrollRef.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - ROW_HEIGHT), animated: false }) : undefined}
              onPress={() => dispatchTour({ type: 'goTo', step: index })}
              style={({ pressed }) => [styles.listRow, index > 0 && styles.listRowRule, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Step ${index + 1}, ${step.title}${isDone ? ', done' : ''}${isHere ? ', current step' : ''}`}
            >
              <View style={[styles.listNumber, isDone && styles.listNumberDone, isHere && styles.listNumberHere]}>
                {isDone ? (
                  <Icon name="check" size={14} color={isHere ? color.onPrimary : color.ok} />
                ) : (
                  <Text style={[styles.listNumberLabel, isHere && { color: color.onPrimary }]}>{index + 1}</Text>
                )}
              </View>
              <Text style={[styles.listTitle, isHere && styles.listTitleHere]}>{step.title}</Text>
              <Icon name="chevronRight" size={18} color={color.chevron} />
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
}
