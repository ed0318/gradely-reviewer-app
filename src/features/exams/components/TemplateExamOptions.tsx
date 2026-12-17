import React from 'react';
import type { ExamForm } from '../hooks/useExamForm';
import { TemplateExamCountField } from './TemplateExamCountField';

/** What a template topic adds to New exam: the number of questions (15 to 50, picked at random). An own topic shows nothing. */
export function TemplateExamOptions({ form }: { form: ExamForm }) {
  if (!form.isTemplateTopic) return null;
  return <TemplateExamCountField count={form.itemCount} bounds={form.templateBounds} hasError={!form.isCountInRange} onType={form.typeTemplateCount} onStep={form.stepTemplateCount} />;
}
