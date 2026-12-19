import React from 'react';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Row } from '@/components/Row';
import { color } from '@/theme/theme';
import { describeTemplateCount, TEMPLATE_WORDS } from '../templateWords';
import type { TemplateSummary } from '../templateTypes';

type Props = {
  topics: readonly TemplateSummary[];
  /** Ids of the topics already on this phone: they carry the word "Added". */
  addedIds: ReadonlySet<string>;
  onOpen: (templateId: string) => void;
};

const describeTopic = (topic: TemplateSummary) => [describeTemplateCount(topic.itemCount), topic.grades].filter(Boolean).join(' · ');

/** The topics of one subject, one ruled row each: its title, how many questions, and "Added" when it is already on this phone. */
export function TemplateTopicRows({ topics, addedIds, onOpen }: Props) {
  return (
    <Card>
      {topics.map((topic, index) => {
        const isAdded = addedIds.has(topic.id);
        return (
          <React.Fragment key={topic.id}>
            {index > 0 && <Divider />}
            <Row
              title={topic.title}
              subtitle={describeTopic(topic)}
              accessibilityLabel={`${topic.title}, ${describeTemplateCount(topic.itemCount)}${isAdded ? ', added to your topics' : ''}`}
              trailingText={isAdded ? TEMPLATE_WORDS.topicAdded : undefined}
              trailingTextColor={color.ok}
              showChevron
              onPress={() => onOpen(topic.id)}
            />
          </React.Fragment>
        );
      })}
    </Card>
  );
}
