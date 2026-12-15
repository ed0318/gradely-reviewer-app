import React from 'react';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/Row';
import { color } from '@/theme/theme';

type Props = { title: string; subtitle: string; hint: string; onPress: () => void };

/** A row of Progress's TODAY card that offers to set a study goal; it opens the dialog Settings uses. One spoken line. */
export function SetStudyGoalRow({ title, subtitle, hint, onPress }: Props) {
  return <Row title={title} subtitle={subtitle} showChevron onPress={onPress} accessibilityLabel={`${title}. ${subtitle}. ${hint}`} leading={<Icon name="add" size={20} color={color.primary} />} />;
}
