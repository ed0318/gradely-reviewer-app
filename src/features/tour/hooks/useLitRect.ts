import { hintFor, type LitLink } from '../resolveLink';
import type { StepHint, TargetId } from '../steps';
import { useTargetRect, type Rect } from '../store';

export type LitRect = { rect: Rect; target: TargetId; hint: StepHint };

/**
 * Where the lit control is: the link's own target, or its fallback when only that one is on screen (an empty
 * list shows the control that makes the first one, never both). Null while nothing has reported a position.
 */
export function useLitRect(link: LitLink | null): LitRect | null {
  const own = useTargetRect(link?.target);
  const fallback = useTargetRect(link?.fallback?.target);
  if (!link) return null;
  if (own) return { rect: own, target: link.target, hint: hintFor(link, link.target) };
  if (link.fallback && fallback) return { rect: fallback, target: link.fallback.target, hint: hintFor(link, link.fallback.target) };
  return null;
}
