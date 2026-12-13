import React from 'react';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { InfoNote } from '@/components/InfoNote';
import { Row } from '@/components/Row';
import type { DataSummaryRead } from '@/db/repositories/dataSummaryReads';
import { color, space } from '@/theme/theme';
import { QuestionsBreakdownRow } from './QuestionsBreakdownRow';

const NOTE = 'Your topics, questions and exams are saved on this phone only. Your account and points are on our server. Keep a backup in case you lose your phone.';

const ROW_HEIGHT = 50;

function CountRow({ title, count }: { title: string; count: number }) {
  return <Row title={title} trailingText={String(count)} trailingTextColor={color.ink} minHeight={ROW_HEIGHT} />;
}

/** The Data summary's body: study material, exams, then the note. Every number sits in the same row as its label. */
export function DataSummaryCards({ summary }: { summary: DataSummaryRead }) {
  return (
    <>
      <Eyebrow label="YOUR STUDY MATERIAL" />
      <Card style={{ marginBottom: space.section }}>
        <CountRow title="Topics" count={summary.topicCount} />
        <Divider />
        <QuestionsBreakdownRow summary={summary} />
      </Card>

      <Eyebrow label="EXAMS" />
      <Card style={{ marginBottom: space.section }}>
        <CountRow title="Exams" count={summary.examCount} />
        <Divider />
        <CountRow title="Attempts finished" count={summary.finishedAttemptCount} />
        <Divider />
        <CountRow title="Attempts in progress" count={summary.inProgressAttemptCount} />
      </Card>

      <InfoNote text={NOTE} />
    </>
  );
}
