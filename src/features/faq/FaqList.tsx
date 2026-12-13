import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Card } from '@/components/Card';
import { Collapsible } from '@/components/Collapsible';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { color, font, space } from '@/theme/theme';
import type { FaqSection } from './faqEntries';

/** One section of the FAQ: its name with the question count, then each question folded over its answer. */
export function FaqList({ section }: { section: FaqSection }) {
  return (
    <>
      <Eyebrow label={section.label} count={section.entries.length} />
      <Card style={{ marginBottom: space.section }}>
        {section.entries.map((entry, index) => (
          <React.Fragment key={entry.q}>
            {index > 0 && <Divider />}
            <Collapsible title={entry.q} minHeight={58}>
              <Text style={styles.answer}>{entry.a}</Text>
            </Collapsible>
          </React.Fragment>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  answer: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 20, color: color.inkMuted, paddingHorizontal: 18, paddingBottom: 16, paddingTop: 2 },
});
