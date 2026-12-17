import React from 'react';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Row } from '@/components/Row';
import { describeTemplateCount } from '../templateWords';
import type { TemplateSummary } from '../templateTypes';

type Props = { templates: readonly TemplateSummary[]; onOpen: (templateId: string) => void };

const describeTemplate = (template: TemplateSummary) => [describeTemplateCount(template.itemCount), template.grades].filter(Boolean).join(' · ');

/** The templates of the person's level, one ruled row each: title and how many questions. */
export function TemplateListRows({ templates, onOpen }: Props) {
  return (
    <Card>
      {templates.map((template, index) => (
        <React.Fragment key={template.id}>
          {index > 0 && <Divider />}
          <Row
            title={template.title}
            subtitle={describeTemplate(template)}
            accessibilityLabel={`${template.title}, ${describeTemplate(template)}`}
            showChevron
            onPress={() => onOpen(template.id)}
          />
        </React.Fragment>
      ))}
    </Card>
  );
}
