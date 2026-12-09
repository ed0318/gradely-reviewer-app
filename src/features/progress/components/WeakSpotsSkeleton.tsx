import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { color, font, radius, space } from '@/theme/theme';
import { TOPIC_FIELD_LABEL } from '../weakSpotsFilterText';

const FOLDS = [0, 1, 2];

type Props = {
  /** The TOPIC label, a field-shaped bone and a scope bone where the scope row will be: only before the options are known. After that the real row is above. */
  showScopeBone: boolean;
  label: string;
};

/** Weak spots while a read is out: a summary-shaped card, then three fold headers, under the scope row the view holds. */
export function WeakSpotsSkeleton({ showScopeBone, label }: Props) {
  return (
    <View accessible accessibilityLabel={label}>
      {showScopeBone && (
        <>
          <Text style={styles.fieldLabel}>{TOPIC_FIELD_LABEL}</Text>
          <Bone width="100%" height={54} style={styles.field} />
          <Bone width="58%" height={10} style={styles.window} />
        </>
      )}
      <Card style={styles.card}>
        <View style={styles.fact}>
          <Bone width="62%" height={11} />
          <Bone width="44%" height={9} />
        </View>
        <Divider />
        <View style={styles.fact}>
          <Bone width="62%" height={11} />
          <Bone width="44%" height={9} />
        </View>
        <Divider />
        <View style={styles.action}>
          <Bone width="100%" height={52} style={styles.button} />
        </View>
      </Card>
      {FOLDS.map((fold) => (
        <Card key={fold} style={styles.card}>
          <View style={styles.fold}>
            <Bone width="40%" height={11} />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // The field's own label and size, so the real field replaces the bone in the same place.
  fieldLabel: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginBottom: 8 },
  field: { borderRadius: radius.field, marginBottom: 10 },
  window: { marginBottom: space.gap },
  card: { marginBottom: 10 },
  fact: { height: 56, justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  action: { padding: 12 },
  button: { borderRadius: 12 },
  fold: { height: 60, justifyContent: 'center', paddingHorizontal: 18 },
});
