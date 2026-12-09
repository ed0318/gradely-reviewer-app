import React from 'react';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';

/** The top of New exam: the back control and the title block, as every pushed screen draws them. */
export function NewExamHeader() {
  return <PushedScreenHeader backLabel="Back" eyebrow="EXAMS" title="New exam" />;
}
