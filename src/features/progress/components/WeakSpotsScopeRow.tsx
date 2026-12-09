import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ComboBox, type ComboOption } from '@/components/ComboBox';
import { color, font, space } from '@/theme/theme';
import { TOPIC_FIELD_EMPTY, TOPIC_FIELD_LABEL, TOPIC_FIELD_SEARCH } from '../weakSpotsFilterText';
import { matchTopicOptions } from '../weakSpotsTopicSearch';

type Props = {
  scopeText: string;
  /** All topics first. With only that, there is nothing to choose and no field. */
  options: ComboOption[];
  value: string;
  onChange: (value: string) => void;
};

/** The first child of Weak spots: the TOPIC field, full width, and under it what the numbers cover. The text wraps, never clamped. */
export function WeakSpotsScopeRow({ scopeText, options, value, onChange }: Props) {
  const search = useCallback((query: string) => matchTopicOptions(options, query), [options]);
  const hasField = options.length > 1;
  return (
    <View style={styles.row}>
      {hasField && (
        <ComboBox
          label={TOPIC_FIELD_LABEL}
          value={value}
          options={options}
          onChange={onChange}
          search={search}
          searchPlaceholder={TOPIC_FIELD_SEARCH}
          emptyText={TOPIC_FIELD_EMPTY}
        />
      )}
      <Text style={[styles.scope, hasField && styles.scopeBelowField]}>{scopeText}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginBottom: space.gap },
  // Plain ink, not the muted caption of v1: this line says what the whole view covers, and carries the full topic name.
  scope: { fontFamily: font.ui, fontSize: 13, color: color.ink },
  scopeBelowField: { marginTop: 10 },
});
