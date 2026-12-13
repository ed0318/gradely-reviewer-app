import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { sendFeedback } from '@/api/feedback';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { SUPPORT_EMAIL } from '@/config/site';
import { INSTALLED_APP_VERSION } from '@/features/account/hooks/useRequiredUpdate';
import { describeFeedbackFailure } from '../feedbackFailure';
import { deviceDetails, feedbackMailto, isFeedbackSendable, type FeedbackKind } from '../feedbackText';
import { openExternal } from '@/features/help/openExternal';
import { useFeedbackScreenshot } from './useFeedbackScreenshot';

/**
 * Everything Send feedback holds: the kind, the message, the screenshot, and how the send is going. The text stays in
 * this state when a send fails or the phone is offline (no draft is saved across launches). A send in flight is
 * aborted when the screen goes away.
 */
export function useFeedbackForm() {
  const [kind, setKind] = useState<FeedbackKind>('problem');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const screenshot = useFeedbackScreenshot();
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => () => inFlight.current?.abort(), []);

  const device = useMemo(
    () =>
      deviceDetails({
        os: Platform.OS,
        version: Platform.Version,
        constants: Platform.constants as unknown as Record<string, unknown>,
        appVersion: INSTALLED_APP_VERSION,
      }),
    [],
  );
  const canSend = isFeedbackSendable(message) && !isSending;

  const send = useCallback(async () => {
    if (!canSend) return;
    const controller = new AbortController();
    inFlight.current = controller;
    setIsSending(true);
    // A fresh try: an earlier offline note must not sit beside a different failure.
    setIsOffline(false);
    try {
      const sent = await sendFeedback({ kind, message: message.trim(), screenshot: screenshot.screenshot?.base64, device, signal: controller.signal });
      setReference(sent.reference);
    } catch (error) {
      if (isRequestCancelled(error)) return;
      if (isOfflineError(error)) setIsOffline(true);
      else {
        const words = describeFeedbackFailure(error);
        Alert.alert(words.title, words.body);
      }
    } finally {
      if (!controller.signal.aborted) setIsSending(false);
    }
  }, [canSend, kind, message, screenshot.screenshot, device]);

  const writeFromMailApp = useCallback(() => void openExternal(feedbackMailto(SUPPORT_EMAIL, kind, message, device), 'mail'), [kind, message, device]);

  return { kind, setKind, message, setMessage, screenshot, isSending, isOffline, reference, canSend, send, writeFromMailApp };
}
