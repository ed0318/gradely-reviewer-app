import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'expo-router';
import { isFreshPhoneLaunch, restartIntoUpdate, TAB_ROOTS, useOtaReady } from '@/state/otaUpdates';
import { NoticeModal } from './NoticeModal';

/**
 * An over-the-air update has downloaded: Reviewer asks for a restart, and there
 * is no way past it but Restart. No close cross, no backdrop tap,
 * and Android's back does nothing (`NoticeModal`).
 *
 * It waits for one of the five tabs. Someone halfway through an exam, a points send,
 * a backup or a form finishes it first: those are pushed screens, and a restart
 * there would lose what is typed and not yet saved. The moment they are back on a tab, it shows.
 *
 * Except on a launch that began as an empty phone on the store build's own
 * code (a fresh install, or cleared app data: signed out): there the update is only the
 * newest code catching up, so it is put in quietly on the tab instead of asked
 * for (`isFreshPhoneLaunch`). Should that restart fail, the modal
 * shows after all.
 */
export function OtaUpdateModal({ inApp }: { inApp: boolean }) {
  const ready = useOtaReady();
  const pathname = usePathname();
  const [state, setState] = useState<'idle' | 'restarting' | 'failed'>('idle');
  const quietTried = useRef(false);

  const visible = inApp && ready && TAB_ROOTS.has(pathname);
  const quiet = isFreshPhoneLaunch() && state !== 'failed';

  useEffect(() => {
    if (!visible || !quiet || quietTried.current) return;
    quietTried.current = true;
    void restartIntoUpdate().then((ok) => {
      if (!ok) setState('failed');
    });
  }, [visible, quiet]);

  if (!visible || quiet) return null;

  const restart = () => {
    setState('restarting');
    void restartIntoUpdate().then((ok) => {
      // On success the app is replaced and nothing here runs again.
      if (!ok) setState('failed');
    });
  };

  return (
    <NoticeModal
      visible
      icon="refresh"
      title="Update ready"
      body={
        state === 'failed'
          ? 'Gradely Reviewer could not restart by itself. Close it and open it again to finish the update. Your topics and exams stay as they are.'
          : 'A new version of Gradely Reviewer has downloaded. Restart to start using it. It takes a few seconds, and your topics and exams stay as they are.'
      }
      actionLabel={state === 'restarting' ? 'Restarting…' : state === 'failed' ? 'Try again' : 'Restart now'}
      onAction={state === 'restarting' ? () => undefined : restart}
    />
  );
}
