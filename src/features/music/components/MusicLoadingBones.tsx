import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';

/** The Music screen while the preferences are read (a local file: a split second). */
export function MusicLoadingBones() {
  return (
    <View accessibilityLabel="Loading music settings">
      <Card style={styles.card}>
        {[0, 1, 2].map((key) => (
          <View key={key} style={styles.row}>
            <Bone width="55%" height={14} />
            <Bone width="30%" height={11} style={styles.second} />
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14 },
  row: { paddingHorizontal: 18, paddingVertical: 16 },
  second: { marginTop: 8 },
});
