import { useCallback, useEffect, useReducer, useRef } from 'react';
import { Keyboard } from 'react-native';
import { isRequestCancelled } from '@/api/errors';
import { previewTransfer, sendPoints } from '@/api/pointTransfers';
import { createId } from '@/lib/ids';
import { checkLowPoints } from '../actions';
import { usePoints } from '@/state/PointsProvider';
import { classifySendFailure } from './sendFailure';
import { useSendableLoad } from './useSendableLoad';
import {
  checkSendForm,
  cleanPointsText,
  findRecipientIdError,
  findMaxSendPoints,
  findPointsError,
  parsePointsText,
  pickDefaultPointsText,
  stepSendPoints,
} from './sendPointsForm';
import { normalizePublicIdText } from '@/lib/publicId';
import { canChange, canSend, createInitialSendState, readPointsText, resolveBackAction, sendReducer, type BackAction } from './sendPointsState';
import { logAction } from '@/devLog/actionLog';

/**
 * Send points: the form, the check, the confirm and the send. The rules are in
 * `sendPointsState.ts`; this runs the requests. One request at a time, each
 * with an AbortController that is aborted when a new one starts, the user
 * cancels the check, or the screen closes, and a late answer is ignored.
 * The idempotency key is made when the confirm step opens and reused by every
 * retry until Change.
 */
export function useSendPoints() {
  const { sendableUnits, applyServerBalance } = usePoints();
  const [state, dispatch] = useReducer(sendReducer, undefined, createInitialSendState);
  const controllerRef = useRef<AbortController | null>(null);
  // A second tap lands before the screen has re-rendered as busy: this makes it do nothing.
  const isRequestRunningRef = useRef(false);
  const maxPoints = findMaxSendPoints(sendableUnits);
  const sendableLoad = useSendableLoad(sendableUnits);
  const { reread: rereadSendable } = sendableLoad;
  const pointsText = readPointsText(state, pickDefaultPointsText(maxPoints));
  const hasNothingToSend = maxPoints === 0;
  const isUnknownAmount = maxPoints === null;

  const startRequest = useCallback((): AbortController => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    return controller;
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const handleFailure = useCallback(
    (error: unknown, controller: AbortController) => {
      if (controller.signal.aborted || isRequestCancelled(error)) return;
      const failure = classifySendFailure(error);
      dispatch({ type: 'request_failed', failure });
      // "You can't send that many": one `GET /me` so the message and the maximum are current.
      if (failure.kind === 'over_sendable') rereadSendable();
    },
    [rereadSendable],
  );

  const changeRecipientId = useCallback((text: string) => dispatch({ type: 'recipient_id_edited', text }), []);
  /** Paste fills the box with the trimmed text and checks it at once; a bad paste shows the normal inline error. */
  const pasteRecipientId = useCallback((text: string) => {
    const trimmed = normalizePublicIdText(text);
    dispatch({ type: 'recipient_id_pasted', text: trimmed, error: findRecipientIdError(trimmed) });
  }, []);
  const changePointsText = useCallback((text: string) => dispatch({ type: 'points_edited', text }), []);
  const stepPoints = useCallback(
    (direction: 1 | -1) => {
      if (maxPoints === null || maxPoints < 1) return;
      dispatch({ type: 'points_edited', text: String(stepSendPoints(parsePointsText(pointsText), direction, maxPoints)) });
    },
    [maxPoints, pointsText],
  );
  const blurRecipientId = useCallback(() => dispatch({ type: 'recipient_id_blurred', error: state.recipientId === '' ? null : findRecipientIdError(state.recipientId) }), [state.recipientId]);
  const blurPoints = useCallback(() => dispatch({ type: 'points_blurred', error: findPointsError(pointsText, maxPoints) }), [pointsText, maxPoints]);

  const check = useCallback(async () => {
    if (isRequestRunningRef.current || state.step !== 'form' || maxPoints === null || state.banner === 'disabled') return;
    Keyboard.dismiss();
    const form = checkSendForm(state.recipientId, pointsText, maxPoints);
    if (!form.isValid) {
      dispatch({ type: 'form_rejected', recipientIdError: form.recipientIdError, pointsError: form.pointsError, pointsText });
      return;
    }
    const request = { recipientPublicId: normalizePublicIdText(state.recipientId), points: parsePointsText(pointsText) ?? 0 };
    logAction('Send › Check', { points: request.points });
    dispatch({ type: 'check_started', request, pointsText: cleanPointsText(pointsText) });
    const controller = startRequest();
    isRequestRunningRef.current = true;
    try {
      const preview = await previewTransfer({ ...request, signal: controller.signal });
      if (!controller.signal.aborted) dispatch({ type: 'check_succeeded', preview, idempotencyKey: createId() });
    } catch (error) {
      handleFailure(error, controller);
    } finally {
      // A newer request (after Back, or a retry) owns the flag now.
      if (controllerRef.current === controller) isRequestRunningRef.current = false;
    }
  }, [state.step, state.banner, state.recipientId, pointsText, maxPoints, startRequest, handleFailure]);

  /** Sends, or retries with the same key after an unclear answer or being offline. */
  const send = useCallback(async () => {
    if (isRequestRunningRef.current || !canSend(state) || !state.request || !state.idempotencyKey) return;
    logAction('Send › Confirm', { points: state.request.points });
    dispatch({ type: 'send_started' });
    const controller = startRequest();
    isRequestRunningRef.current = true;
    try {
      const sent = await sendPoints({ idempotencyKey: state.idempotencyKey, ...state.request, signal: controller.signal });
      if (controller.signal.aborted) return;
      applyServerBalance(sent.balanceUnits, sent.sendableUnits);
      void checkLowPoints(sent.balanceUnits).catch((error: unknown) => console.warn('[reviewer] low points check failed', error));
      dispatch({ type: 'send_succeeded', sent });
    } catch (error) {
      handleFailure(error, controller);
    } finally {
      // A newer request (after Back, or a retry) owns the flag now.
      if (controllerRef.current === controller) isRequestRunningRef.current = false;
    }
  }, [state, startRequest, applyServerBalance, handleFailure]);

  const change = useCallback(() => dispatch({ type: 'change_pressed' }), []);

  /** Back from the check: the request is cancelled and the form is as it was. */
  const cancelCheck = useCallback(() => {
    controllerRef.current?.abort();
    isRequestRunningRef.current = false;
    dispatch({ type: 'check_cancelled' });
  }, []);

  const backAction: BackAction = resolveBackAction(state);

  return {
    state,
    maxPoints,
    pointsText,
    hasNothingToSend,
    sendableStatus: sendableLoad.status,
    retrySendable: sendableLoad.retry,
    isUnknownAmount,
    canChange: canChange(state),
    backAction,
    canContinue: !isUnknownAmount && !hasNothingToSend && checkSendForm(state.recipientId, pointsText, maxPoints).isValid && state.banner !== 'disabled',
    changeRecipientId,
    pasteRecipientId,
    changePointsText,
    stepPoints,
    blurRecipientId,
    blurPoints,
    check,
    send,
    change,
    cancelCheck,
  };
}
