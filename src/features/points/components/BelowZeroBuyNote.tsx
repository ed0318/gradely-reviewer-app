import React from 'react';
import { InfoNote } from '@/components/InfoNote';
import { describeBuyBelowZeroNote, isBalanceBelowZero } from '../refundWords';

/** On the Buy screen, above the packs: what a balance below zero does to the next purchase. Nothing at zero or above. */
export function BelowZeroBuyNote({ balanceUnits }: { balanceUnits: number | null }) {
  if (balanceUnits === null || !isBalanceBelowZero(balanceUnits)) return null;
  return <InfoNote icon="info" tone="danger" text={describeBuyBelowZeroNote(balanceUnits)} />;
}
