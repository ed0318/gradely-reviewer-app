import { useCallback, useMemo, useState } from 'react';
import type { DeclaredAge } from '@/api/auth';
import { manilaParts } from '@/lib/manilaDay';
import { serverNow } from '@/lib/serverClock';
import { listBirthMonthOptions, listBirthYearOptions } from '../birthMonthOptions';
import { bandOn, type AgeBand } from '../declaredAgeBand';
import { useUnderAgeRefusal } from './useUnderAgeRefusal';

type Fields = { month: string; year: string; isGuardianAgreed: boolean };
const EMPTY_FIELDS: Fields = { month: '', year: '', isGuardianAgreed: false };

/**
 * The age dialog's state: month and year (nothing pre-filled), the parent or guardian tick for ages 11 and 12, the
 * under-11 refusal (kept on the phone for 24 hours, `useUnderAgeRefusal`) and a message line. The band is judged on
 * the server's clock, Manila's calendar. Which request the answer goes to is the caller's business (`useAuthForm`).
 */
export function useDeclaredAge() {
  const [isOpen, setIsOpen] = useState(false);
  const [isRefused, setIsRefused] = useState(false);
  const { checkBlocked, recordRefusal } = useUnderAgeRefusal();
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  // The server asked for the tick although this phone put the person in the 13-and-up band (a month boundary).
  const [isGuardianDemanded, setIsGuardianDemanded] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // The clock is read when the dialog opens, not on every render, so the option lists below stay cached while it is open.
  const [nowMs, setNowMs] = useState(serverNow);
  const birthYear = fields.year ? Number(fields.year) : null;
  const birthMonth = fields.month ? Number(fields.month) : null;
  const band: AgeBand | null = birthYear !== null && birthMonth !== null ? bandOn(birthYear, birthMonth, nowMs) : null;
  const showsGuardian = band === 'eleven_to_twelve' || (band !== null && isGuardianDemanded);
  const canContinue = band !== null && (!showsGuardian || fields.isGuardianAgreed);

  const yearOptions = useMemo(() => listBirthYearOptions(nowMs), [nowMs]);
  const monthOptions = useMemo(() => listBirthMonthOptions(birthYear, nowMs), [birthYear, nowMs]);

  const refuse = useCallback(() => {
    setNowMs(serverNow());
    recordRefusal();
    setFields(EMPTY_FIELDS);
    setMessage(null);
    setIsRefused(true);
    setIsOpen(true);
  }, [recordRefusal]);

  /** Opens with empty fields, or straight to the refusal when this phone refused an under-11 in the last 24 hours. */
  const open = useCallback(() => {
    setNowMs(serverNow());
    setFields(EMPTY_FIELDS);
    setIsGuardianDemanded(false);
    setMessage(null);
    setIsRefused(checkBlocked());
    setIsOpen(true);
  }, [checkBlocked]);

  const close = useCallback(() => {
    setIsOpen(false);
    setIsRefused(false);
    setFields(EMPTY_FIELDS);
    setIsGuardianDemanded(false);
    setMessage(null);
  }, []);

  /** A change of month or year starts the judgement over: the tick, the server's demand and the message go. */
  const changeDate = (patch: Partial<Pick<Fields, 'month' | 'year'>>) => {
    setMessage(null);
    setIsGuardianDemanded(false);
    setFields((current) => {
      const next = { ...current, ...patch, isGuardianAgreed: false };
      // This year has fewer months to offer than the last one: a month that has not come yet is dropped.
      const today = manilaParts(nowMs);
      if (Number(next.year) === today.year && Number(next.month) > today.month) next.month = '';
      return next;
    });
  };

  /** The age to send, or null while the dialog is not ready to continue. */
  const readDeclaredAge = (): DeclaredAge | null => {
    if (!canContinue || birthYear === null || birthMonth === null) return null;
    return { birthYear, birthMonth, isGuardianAgreed: showsGuardian && fields.isGuardianAgreed };
  };

  return {
    isOpen,
    isRefused,
    /** Reads the clock now: true while this phone's under-11 refusal is less than 24 hours old. */
    checkBlocked,
    month: fields.month,
    year: fields.year,
    isGuardianAgreed: fields.isGuardianAgreed,
    band,
    showsGuardian,
    canContinue,
    message,
    monthOptions,
    yearOptions,
    open,
    close,
    refuse,
    setMonth: (month: string) => changeDate({ month }),
    setYear: (year: string) => changeDate({ year }),
    setGuardianAgreed: (isAgreed: boolean) => setFields((current) => ({ ...current, isGuardianAgreed: isAgreed })),
    /** The server wants the tick: shows it, unticked, and keeps the dialog open. */
    demandGuardian: (serverMessage: string) => {
      setIsGuardianDemanded(true);
      setFields((current) => ({ ...current, isGuardianAgreed: false }));
      setMessage(serverMessage);
    },
    showMessage: setMessage,
    readDeclaredAge,
  };
}
