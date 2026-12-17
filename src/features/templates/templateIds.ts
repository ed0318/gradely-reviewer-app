import type { TemplateLevel } from './templateTypes';

/**
 * A template's id starts with its level's prefix (`'hs-mathematics'`), so a topic's `template_id` says which level
 * it belongs to without loading any content. The content test holds every template to this.
 */
export const TEMPLATE_ID_PREFIX: Record<TemplateLevel, string> = {
  elementary: 'el-',
  high_school: 'hs-',
  college: 'co-',
  board_exam: 'bd-',
};

export function findTemplateLevel(templateId: string): TemplateLevel | null {
  for (const [level, prefix] of Object.entries(TEMPLATE_ID_PREFIX)) {
    if (templateId.startsWith(prefix)) return level as TemplateLevel;
  }
  return null;
}
