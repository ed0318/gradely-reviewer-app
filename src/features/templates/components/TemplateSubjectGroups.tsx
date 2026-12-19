import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/Row';
import { color, space } from '@/theme/theme';
import { describeSubjectCount, describeSubjectForSpeech, TEMPLATE_WORDS } from '../templateWords';
import type { SubjectSummary } from '../templateTypes';

type Props = {
  readySubjects: readonly SubjectSummary[];
  comingSoonSubjects: readonly SubjectSummary[];
  onOpen: (subjectKey: string) => void;
};

/** The level's subjects in two groups: the ones with topics, which open, then the ones coming soon, which only say so. */
export function TemplateSubjectGroups({ readySubjects, comingSoonSubjects, onOpen }: Props) {
  return (
    <View style={styles.groups}>
      {readySubjects.length > 0 && (
        <View>
          <Eyebrow label={TEMPLATE_WORDS.groupSubjects} count={readySubjects.length} />
          <Card>
            {readySubjects.map((subject, index) => (
              <React.Fragment key={subject.subjectKey}>
                {index > 0 && <Divider />}
                <Row
                  title={subject.subject}
                  subtitle={describeSubjectCount(subject.topicCount, subject.itemCount)}
                  accessibilityLabel={describeSubjectForSpeech(subject.subject, subject.topicCount, subject.itemCount)}
                  showChevron
                  onPress={() => onOpen(subject.subjectKey)}
                />
              </React.Fragment>
            ))}
          </Card>
        </View>
      )}
      {comingSoonSubjects.length > 0 && (
        <View>
          <Eyebrow label={TEMPLATE_WORDS.groupComingSoon} count={comingSoonSubjects.length} />
          <Card>
            {comingSoonSubjects.map((subject, index) => (
              <React.Fragment key={subject.subjectKey}>
                {index > 0 && <Divider />}
                <Row
                  title={subject.subject}
                  subtitle={TEMPLATE_WORDS.comingSoon}
                  trailing={<Icon name="clock" size={18} color={color.inkMuted} />}
                  disabledLabel={describeSubjectForSpeech(subject.subject, 0, 0)}
                />
              </React.Fragment>
            ))}
          </Card>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Groups are 22 apart.
  groups: { gap: space.section },
});
