import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Icon, type IconName } from '@/components/Icon';
import { Row } from '@/components/Row';
import { Sheet, type SheetHandle } from '@/components/Sheet';
import { color, font, radius, space } from '@/theme/theme';

type Props = {
  visible: boolean;
  /** Closed without a choice (swiped away, or Android back). */
  onClose: () => void;
  onImportTemplate: () => void;
  onWriteOwn: () => void;
};

const iconBox = (icon: IconName) => (
  <View style={styles.icon}>
    <Icon name={icon} size={19} color={color.primary} />
  </View>
);

/** What New topic asks first: start from a ready-made template, or write the questions yourself. */
export function NewTopicChooser({ visible, onClose, onImportTemplate, onWriteOwn }: Props) {
  const sheetRef = useRef<SheetHandle>(null);
  const isPickedRef = useRef(false);

  useEffect(() => {
    if (visible) {
      isPickedRef.current = false;
      sheetRef.current?.expand();
    } else sheetRef.current?.close();
  }, [visible]);

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      // Swiped or back-pressed away with nothing chosen: tell the owner, so it is not left "open".
      if (!isOpen && !isPickedRef.current) onClose();
    },
    [onClose],
  );
  const choose = useCallback((action: () => void) => {
    isPickedRef.current = true;
    action();
  }, []);

  return (
    <Sheet ref={sheetRef} onOpenChange={handleOpenChange}>
      <View style={styles.root}>
        <Text style={styles.title} accessibilityRole="header">
          New topic
        </Text>
        <Card>
          <Row
            minHeight={72}
            leading={iconBox('resources')}
            title="Import a template"
            subtitle="Start from ready-made questions for your level."
            showChevron
            onPress={() => choose(onImportTemplate)}
          />
          <Divider />
          <Row
            minHeight={72}
            leading={iconBox('edit')}
            title="Write my own questions"
            subtitle="Make an empty topic and add questions yourself."
            showChevron
            onPress={() => choose(onWriteOwn)}
          />
        </Card>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 22 },
  title: { fontFamily: font.title, fontSize: 24, color: color.ink },
  icon: { width: 36, height: 36, borderRadius: radius.field, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
});
