import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CardSlice } from '@/components/CardSlice';
import { Icon } from '@/components/Icon';
import { IOS, IOS_DIM, RIPPLE } from '@/theme/press';
import { color, font } from '@/theme/theme';
import { describeBrowseSetCount, describeBrowseSetLabel } from '../templateBrowseWords';

type Props = { templateId: string; title: string; questionCount: number; gradesText?: string | null; isExpanded: boolean; isFirst: boolean; isLast: boolean; onToggle: (templateId: string) => void };

/** One set, read only: the whole row opens or closes its questions. No box, no import. */
export const TemplateBrowseSetRow = React.memo(function TemplateBrowseSetRow({ templateId, title, questionCount, gradesText = null, isExpanded, isFirst, isLast, onToggle }: Props) {
  return (
    <CardSlice isFirst={isFirst} isLast={isLast}>
      <Pressable
        onPress={() => onToggle(templateId)}
        accessibilityRole="button"
        accessibilityLabel={describeBrowseSetLabel(title, questionCount, isExpanded, gradesText)}
        accessibilityState={{ expanded: isExpanded }}
        android_ripple={RIPPLE}
        style={({ pressed }) => [styles.row, IOS && pressed && IOS_DIM]}
      >
        <View style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.count}>{describeBrowseSetCount(questionCount, gradesText)}</Text>
        </View>
        <View style={styles.chevron}>
          <Icon name={isExpanded ? 'chevronUp' : 'expandMore'} size={22} color={color.chevron} />
        </View>
      </Pressable>
    </CardSlice>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, backgroundColor: color.surface, paddingLeft: 18, paddingVertical: 10 },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  count: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  chevron: { width: 48, alignItems: 'center', justifyContent: 'center' },
});
