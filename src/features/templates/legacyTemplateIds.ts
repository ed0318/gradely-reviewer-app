/**
 * The 13 one-per-subject templates shipped on 18 Dec, before templates became topics. A phone that imported one
 * holds a topic with that id as its `template_id`; the topic keeps working and stays locked, but no template has
 * that id any more. No topic template may reuse one (the content test holds it). Frozen: never edited.
 */
export const LEGACY_TEMPLATE_IDS: readonly string[] = [
  'el-english',
  'el-filipino',
  'el-mathematics',
  'el-science',
  'hs-english',
  'hs-filipino',
  'hs-mathematics',
  'hs-science',
  'co-purposive-communication',
  'co-mathematics-modern-world',
  'co-readings-philippine-history',
  'bd-let-general-education',
  'bd-let-professional-education',
];
