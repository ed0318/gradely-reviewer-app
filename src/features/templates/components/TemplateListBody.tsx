import React from 'react';
import { StyleSheet, View } from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { Segmented } from '@/components/Segmented';
import { space } from '@/theme/theme';
import { BOARD_EXAMS } from '../levelSubjects';
import type { TemplateSubjectsState } from '../hooks/useTemplateSubjects';
import { TEMPLATE_WORDS } from '../templateWords';
import { TemplateDisclaimer } from './TemplateDisclaimer';
import { TemplateLevelLine } from './TemplateLevelLine';
import { TemplateSubjectGroups } from './TemplateSubjectGroups';
import type { BoardExam } from '../templateTypes';

type Props = { list: TemplateSubjectsState; onOpen: (subjectKey: string) => void; onWriteOwn: () => void };

const BOARD_OPTIONS = BOARD_EXAMS.map((exam) => ({ key: exam.key, label: exam.label }));

/** What the Templates screen draws for the person's level: the level line, the Board exam filter, the subjects, or the message when there is nothing to list. */
export function TemplateListBody({ list, onOpen, onWriteOwn }: Props) {
  if (list.level === null) return <EmptyState icon="level" title={TEMPLATE_WORDS.noLevelTitle} subtitle={TEMPLATE_WORDS.noLevelSubtitle} />;
  if (list.level === 'other') {
    return (
      <EmptyStateWithAction icon="resources" title={TEMPLATE_WORDS.otherEmptyTitle} subtitle={TEMPLATE_WORDS.otherEmptySubtitle} actionLabel="Write my own questions" onAction={onWriteOwn} />
    );
  }
  return (
    <>
      <TemplateLevelLine level={list.level} otherText={list.otherText} />
      {list.level === 'board_exam' && (
        <View style={styles.block}>
          <Segmented options={BOARD_OPTIONS} value={list.boardKey} onChange={(key) => list.setBoardKey(key as BoardExam)} wrapAtLargeText />
        </View>
      )}
      {list.isBoardComingSoon ? (
        <EmptyState icon="clock" title={TEMPLATE_WORDS.boardComingSoonTitle} subtitle={TEMPLATE_WORDS.boardComingSoonSubtitle} />
      ) : (
        <>
          <TemplateSubjectGroups readySubjects={list.readySubjects} comingSoonSubjects={list.comingSoonSubjects} onOpen={onOpen} />
          <View style={styles.disclaimer}>
            <TemplateDisclaimer />
          </View>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: space.section },
  disclaimer: { marginTop: 14 },
});
