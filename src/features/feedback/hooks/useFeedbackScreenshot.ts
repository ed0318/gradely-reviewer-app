import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SCREENSHOT_TOO_LARGE_BODY, SCREENSHOT_TOO_LARGE_TITLE } from '../feedbackFailure';
import { SCREENSHOT_MAX_BASE64 } from '../feedbackText';

export type FeedbackScreenshot = { uri: string; base64: string };

/**
 * The optional screenshot: one picture from the library, re-encoded smaller, kept as base64 for the send. A picture
 * too big for the server is refused here, before anything is sent. Nothing is saved: it lives while the screen does.
 */
export function useFeedbackScreenshot() {
  const [screenshot, setScreenshot] = useState<FeedbackScreenshot | null>(null);

  const pick = useCallback(async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true });
      const asset = picked.canceled ? null : picked.assets[0];
      if (!asset?.base64) return;
      if (asset.base64.length > SCREENSHOT_MAX_BASE64) {
        Alert.alert(SCREENSHOT_TOO_LARGE_TITLE, SCREENSHOT_TOO_LARGE_BODY);
        return;
      }
      setScreenshot({ uri: asset.uri, base64: asset.base64 });
    } catch (error) {
      console.warn('[reviewer] could not pick a screenshot', error);
      Alert.alert('Could not add the screenshot', 'Try again, or send your message without it.');
    }
  }, []);

  const remove = useCallback(() => setScreenshot(null), []);
  return { screenshot, pick, remove };
}
