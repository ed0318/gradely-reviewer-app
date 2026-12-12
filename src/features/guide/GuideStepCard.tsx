import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Collapsible } from '@/components/Collapsible';
import { Icon } from '@/components/Icon';
import { color, font, space } from '@/theme/theme';
import { GuideGoLink } from './GuideGoLink';
import { GuideTodoList } from './GuideTodoList';
import type { GuideStep } from './guideTypes';

/**
 * One numbered step of How to use the Reviewer: folded to its title and summary, opening to the
 * to-do, a tip and a way to go there. Step 1 starts open. A port of gradely-app's card without its plan lock.
 */
export function GuideStepCard({ step, number }: { step: GuideStep; number: number }) {
  const header = (
    <View style={styles.header}>
      <View style={styles.number}>
        <Text style={styles.numberLabel} maxFontSizeMultiplier={1.3}>
          {number}
        </Text>
      </View>
      <View style={styles.headerText}>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.summary}>{step.summary}</Text>
      </View>
    </View>
  );

  return (
    <Card style={styles.card}>
      <Collapsible
        minHeight={0}
        defaultOpen={number === 1}
        chevronStyle={styles.chevron}
        header={header}
        accessibilityLabel={`Step ${number}, ${step.title}. ${step.summary}`}
      >
        <View style={styles.body}>
          <GuideTodoList lines={step.todo} />
          {step.tip ? (
            <View style={styles.tip}>
              <Icon name="info" size={15} color={color.primary} />
              <Text style={styles.tipText}>{step.tip}</Text>
            </View>
          ) : null}
          {step.go ? <GuideGoLink label={step.go.label} href={step.go.href} /> : null}
        </View>
      </Collapsible>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: space.gap },
  chevron: { top: '50%', marginTop: -10, right: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingLeft: 16, paddingRight: 44 },
  headerText: { flex: 1, minWidth: 0 },
  number: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberLabel: { fontFamily: font.monoStrong, fontSize: 13, color: color.primary },
  title: { fontFamily: font.rowTitle, fontSize: 15, color: color.ink },
  summary: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  body: { paddingLeft: 60, paddingRight: 18, paddingBottom: 16, gap: 8 },
  tip: { flexDirection: 'row', gap: 8, backgroundColor: color.paper, borderRadius: 6, padding: 10, marginTop: 4 },
  tipText: { flex: 1, fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.inkMuted },
});
