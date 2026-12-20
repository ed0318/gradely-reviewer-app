import React from 'react';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Row } from '@/components/Row';
import type { TemplateSubject } from '../templateTypes';
import { describeSubjectCounts } from '../templateImportWords';

type Props = { subjects: readonly TemplateSubject[]; onOpen: (subjectKey: string) => void };

/** The level's subjects that have questions, in the catalogue's order, each with its sets and questions. A subject opens its question sets. */
export function TemplateSubjectList({ subjects, onOpen }: Props) {
  return (
    <Card>
      {subjects.map((entry, index) => (
        <React.Fragment key={entry.subjectKey}>
          {index > 0 && <Divider />}
          <Row title={entry.subject} subtitle={describeSubjectCounts(entry.setCount, entry.questionCount)} showChevron onPress={() => onOpen(entry.subjectKey)} />
        </React.Fragment>
      ))}
    </Card>
  );
}
