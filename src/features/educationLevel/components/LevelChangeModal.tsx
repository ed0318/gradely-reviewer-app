import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { FormMessage } from '@/components/FormMessage';
import { Icon } from '@/components/Icon';
import { backUpNow } from '@/features/backup/actions';
import { color, font, radius } from '@/theme/theme';
import { LEVEL_WORDS } from '../levelWords';
import { LevelShortActions, type PointsPath } from './LevelShortActions';

type Props = {
  visible: boolean;
  levelLabel: string;
  costUnits: number;
  balanceUnits: number | null;
  /** More than 0 = not enough points: the modal shows the shortfall and Buy / Earn points in place of Yes (stacked, with No last). */
  shortByUnits: number;
  isBusy: boolean;
  errorMessage: string | null;
  onNo: () => void;
  onYes: () => void;
  onGetPoints: (path: PointsPath) => void;
};

type BackupState = 'idle' | 'saving' | 'saved' | 'failed';
const BACKUP_LABELS: Record<BackupState, string> = {
  idle: 'Back up first',
  saving: 'Backing up...',
  saved: 'Backup saved',
  failed: "Backup didn't work. Try again",
};

/**
 * The one simple modal for a level change. It is not built on `ConfirmDeleteModal`: that one closes the moment Yes is pressed,
 * has no busy state or error line (this one stays open while the server answers and shows what went wrong), has fixed
 * Cancel/confirm buttons where Ed's design says No / Yes, and its backup is a step that runs before confirming, not a link.
 * It says what is erased, what it costs, the balance after, that it cannot be undone, a small "Back up first" link, and No / Yes.
 */
export function LevelChangeModal({ visible, levelLabel, costUnits, balanceUnits, shortByUnits, isBusy, errorMessage, onNo, onYes, onGetPoints }: Props) {
  const isShort = shortByUnits > 0;
  const balanceAfterUnits = balanceUnits === null ? null : Math.max(0, balanceUnits - costUnits);
  const [backup, setBackup] = useState<BackupState>('idle');
  const abortRef = useRef<AbortController | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  // Starts fresh each time it opens (set while rendering, not in an effect).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setBackup('idle');
  }
  useEffect(() => () => abortRef.current?.abort(), []);

  const backUp = () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBackup('saving');
    backUpNow(undefined, controller.signal)
      .then(() => !controller.signal.aborted && setBackup('saved'))
      .catch(() => !controller.signal.aborted && setBackup('failed'));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={isBusy ? undefined : onNo}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            {isShort ? LEVEL_WORDS.shortTitle(shortByUnits) : LEVEL_WORDS.askTitle(levelLabel)}
          </Text>
          {isShort ? (
            <>
              <Text style={styles.body}>{LEVEL_WORDS.shortBody(costUnits, balanceUnits)}</Text>
              <Text style={styles.detail}>{LEVEL_WORDS.shortNote}</Text>
            </>
          ) : (
            <>
              <Text style={styles.body}>{LEVEL_WORDS.askBody(costUnits)}</Text>
              {balanceAfterUnits !== null && <Text style={styles.detail}>{LEVEL_WORDS.balanceAfter(balanceAfterUnits)}</Text>}
              <Text style={styles.detail}>{LEVEL_WORDS.cannotUndo}</Text>
              <Pressable
                onPress={backUp}
                disabled={backup === 'saving' || backup === 'saved'}
                hitSlop={8}
                style={styles.link}
                accessibilityRole="button"
                accessibilityLabel={BACKUP_LABELS[backup]}
                accessibilityState={{
                  disabled: backup === 'saving' || backup === 'saved',
                }}
              >
                {backup === 'saving' && <ActivityIndicator size="small" color={color.primary} />}
                {backup === 'saved' && <Icon name="check" size={16} color={color.ok} />}
                <Text style={[styles.linkLabel, backup === 'saved' && { color: color.ok }, backup === 'failed' && { color: color.rust }]}>{BACKUP_LABELS[backup]}</Text>
              </Pressable>
            </>
          )}
          <FormMessage text={errorMessage} />
          {isShort ? (
            <LevelShortActions onGetPoints={onGetPoints} onNo={onNo} isBusy={isBusy} />
          ) : (
            <View style={styles.actions}>
              <Pressable style={styles.no} onPress={onNo} disabled={isBusy} accessibilityRole="button" accessibilityLabel="No" accessibilityState={{ disabled: isBusy }}>
                <Text style={styles.noLabel}>No</Text>
              </Pressable>
              <Pressable
                style={[styles.yes, isBusy && styles.busy]}
                onPress={onYes}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityLabel="Yes"
                accessibilityState={{ disabled: isBusy, busy: isBusy }}
              >
                {isBusy ? <ActivityIndicator size="small" color={color.onPrimary} /> : <Text style={styles.yesLabel}>Yes</Text>}
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 34, 51,0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: color.sheet,
    borderRadius: radius.card,
    padding: 20,
    paddingTop: 22,
  },
  title: {
    fontFamily: font.sheetTitle,
    fontSize: 25,
    letterSpacing: -0.5,
    color: color.ink,
  },
  body: {
    fontFamily: font.uiRegular,
    fontSize: 14,
    lineHeight: 20,
    color: color.inkMuted,
    marginTop: 14,
  },
  detail: {
    fontFamily: font.ui,
    fontSize: 14,
    lineHeight: 20,
    color: color.ink,
    marginTop: 8,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  linkLabel: { fontFamily: font.eyebrow, fontSize: 13, color: color.primary },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  no: {
    flex: 1,
    minHeight: 50,
    borderRadius: radius.field,
    backgroundColor: color.rule,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noLabel: { fontFamily: font.eyebrow, fontSize: 14, color: color.ink },
  yes: {
    flex: 1,
    minHeight: 50,
    borderRadius: radius.field,
    backgroundColor: color.rust,
    alignItems: 'center',
    justifyContent: 'center',
  },
  busy: { opacity: 0.6 },
  yesLabel: { fontFamily: font.eyebrow, fontSize: 14, color: color.onPrimary },
});
