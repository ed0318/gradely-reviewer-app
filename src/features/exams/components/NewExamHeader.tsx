import React from 'react';
import { BackBar } from '@/components/BackBar';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';

/** The top of New exam: the back control and the title block, as gradely-app's New class draws them. */
export function NewExamHeader() {
  return (
    <>
      <BackBar label="Back" />
      <PushedScreenHeader eyebrow="EXAMS" title="New exam" />
    </>
  );
}
