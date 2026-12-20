import React from 'react';
import { NoticeModal } from '@/components/NoticeModal';
import { TOPIC_FULL_BODY, TOPIC_FULL_TITLE } from '@/features/questions/topicLimitWords';

/** Add question on a topic that holds its limit: says so, and the one button closes it. */
export function TopicFullNotice({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return <NoticeModal visible={visible} icon="error" tone="danger" title={TOPIC_FULL_TITLE} body={TOPIC_FULL_BODY} actionLabel="Got it" onAction={onClose} />;
}
