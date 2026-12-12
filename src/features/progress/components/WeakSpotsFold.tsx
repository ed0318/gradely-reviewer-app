import React, { useCallback } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { Card } from '@/components/Card';
import { Collapsible } from '@/components/Collapsible';
import { Divider } from '@/components/Divider';
import type { TargetId } from '@/features/tour/steps';
import type { FoldKey } from '../hooks/useWeakSpotsFolds';

type Props = {
  foldKey: FoldKey;
  title: string;
  /** One short line: the fold clips it to one line. */
  preview: string;
  isOpen: boolean;
  onToggle: (key: FoldKey, isOpen: boolean) => void;
  /** Where the fold sits in the scroll content, so a page turn can come back to its header. */
  onLayoutTop: (key: FoldKey, top: number) => void;
  /** Set when the tour points at this fold's header. */
  tourTarget?: TargetId;
  children: React.ReactNode;
};

/** One section of Weak spots: a card whose header says what is inside and whose body folds away. */
export function WeakSpotsFold({ foldKey, title, preview, isOpen, onToggle, onLayoutTop, tourTarget, children }: Props) {
  const isReducedMotion = useReducedMotion();
  const toggle = useCallback((next: boolean) => onToggle(foldKey, next), [onToggle, foldKey]);
  const reportTop = useCallback((event: LayoutChangeEvent) => onLayoutTop(foldKey, event.nativeEvent.layout.y), [onLayoutTop, foldKey]);
  return (
    <View style={styles.fold} onLayout={reportTop}>
      <Card>
        <Collapsible minHeight={60} title={title} subtitle={preview} open={isOpen} onToggle={toggle} animated={!isReducedMotion} tourTarget={tourTarget}>
          {/* A folded body stays mounted at height 0, so a screen reader is told to skip it. */}
          <View accessibilityElementsHidden={!isOpen} importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}>
            <Divider />
            {children}
          </View>
        </Collapsible>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  fold: { marginBottom: 10 },
});
