import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { useControlledSheet } from '@/components/useControlledSheet';
import { color, font } from '@/theme/theme';

/** "Why ad points stay with you": the one text the copy deck uses wherever the rule is explained. */
export function WhyAdPointsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { sheetRef, onOpenChange } = useControlledSheet(visible, onClose);
  return (
    <Sheet ref={sheetRef} onOpenChange={onOpenChange}>
      <View style={styles.root}>
        <Text style={styles.title} accessibilityRole="header">
          Why ad points stay with you
        </Text>
        <Text style={styles.body}>
          Points from ads are for your own exams. The ad rules do not let rewards from ads go to another person. Points sent to you cannot be sent on either, so points are never passed along again. Points you buy can be sent.
        </Text>
        <Button label="Got it" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 22 },
  title: { fontFamily: font.title, fontSize: 24, lineHeight: 29, color: color.ink },
  body: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 21, color: color.inkMuted },
});
