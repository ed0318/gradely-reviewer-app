import React from 'react';
import { Card } from '@/components/Card';
import { Collapsible } from '@/components/Collapsible';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { space } from '@/theme/theme';
import { HelpTopicBody } from './HelpTopicBody';
import type { HelpTopic } from './helpTopics';

/** The common problems, each folded under its title, like the FAQ's questions. */
export function HelpTopicList({ topics }: { topics: readonly HelpTopic[] }) {
  return (
    <>
      <Eyebrow label="COMMON PROBLEMS" count={topics.length} />
      <Card style={{ marginBottom: space.section }}>
        {topics.map((topic, index) => (
          <React.Fragment key={topic.id}>
            {index > 0 && <Divider />}
            <Collapsible title={topic.title} minHeight={58}>
              <HelpTopicBody blocks={topic.body} />
            </Collapsible>
          </React.Fragment>
        ))}
      </Card>
    </>
  );
}
