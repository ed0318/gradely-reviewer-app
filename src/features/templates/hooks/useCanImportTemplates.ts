import { useSignedInSession } from '@/state/AccountProvider';

/**
 * Whether this person has templates to import: every level but Other. A person with no level yet still gets the entry, and the
 * subjects screen asks them to pick a level first.
 */
export function useCanImportTemplates(): boolean {
  return useSignedInSession().account.educationLevel !== 'other';
}
