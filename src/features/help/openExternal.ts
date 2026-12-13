import { Alert, Linking } from 'react-native';
import { SUPPORT_EMAIL } from '@/config/site';

/** What was being opened, so the words say what to do next. */
export type ExternalKind = 'mail' | 'web';

const FAILURE_WORDS: Record<ExternalKind, { title: string; message: string }> = {
  mail: { title: 'No email app on this phone', message: `Write to ${SUPPORT_EMAIL} from any email app.` },
  web: { title: 'Could not open the website', message: 'Check your internet and try again.' },
};

/** Opens a page or the mail app, and says what to do when the phone cannot. */
export async function openExternal(url: string, kind: ExternalKind): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(FAILURE_WORDS[kind].title, FAILURE_WORDS[kind].message);
  }
}
