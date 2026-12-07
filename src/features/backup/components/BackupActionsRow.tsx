import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius, space } from '@/theme/theme';

type Props = {
  isBackingUp: boolean;
  isCancelling: boolean;
  /** Written and going up to the cloud: it cannot be cancelled now. */
  isUploading: boolean;
  /** Written and being finished: it cannot be cancelled now either. */
  isFinishing: boolean;
  /** How far Back up now has got, in whole percent; null until reading starts. */
  percent: number | null;
  /** Something else is running. */
  isOtherBusy: boolean;
  /** The file picker is opening. */
  isPicking: boolean;
  onBackUp: () => void;
  onCancel: () => void;
  onRestoreFile: () => void;
};

function describeProgress({ isUploading, isFinishing, isCancelling, percent }: Pick<Props, 'isUploading' | 'isFinishing' | 'isCancelling' | 'percent'>): string {
  if (isUploading) return 'Uploading…';
  if (isFinishing) return 'Finishing…';
  if (isCancelling) return 'Cancelling…';
  return percent !== null ? `Cancel (${percent}%)` : 'Cancel';
}

/** Back up now (which becomes Cancel while it runs) beside Restore file. */
export function BackupActionsRow(props: Props) {
  const { isBackingUp, isCancelling, isUploading, isFinishing, percent, isOtherBusy, isPicking, onBackUp, onCancel, onRestoreFile } = props;
  const isBackUpOff = isOtherBusy || isCancelling || isUploading || isFinishing;
  const progressWords = isUploading ? 'Uploading' : isFinishing ? 'Finishing' : percent !== null ? `${percent} percent` : undefined;
  return (
    <View style={styles.row}>
      <Pressable
        style={styles.backUpNow}
        disabled={isBackUpOff}
        accessibilityRole="button"
        accessibilityLabel={isBackingUp ? 'Cancel the backup' : undefined}
        accessibilityValue={isBackingUp ? { text: progressWords } : undefined}
        accessibilityState={{ disabled: isBackUpOff }}
        onPress={isBackingUp ? onCancel : onBackUp}
      >
        {isBackingUp ? (
          <>
            <ActivityIndicator color={color.onPrimary} size="small" />
            <Text style={styles.backUpNowLabel}>{describeProgress(props)}</Text>
          </>
        ) : (
          <>
            <Icon name="backup" size={18} color={color.onPrimary} />
            <Text style={styles.backUpNowLabel}>Back up now</Text>
          </>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: isPicking, disabled: isBackingUp || isOtherBusy }}
        style={[styles.restoreFile, isBackingUp && styles.locked]}
        disabled={isBackingUp || isOtherBusy}
        onPress={onRestoreFile}
      >
        {isPicking ? (
          <ActivityIndicator color={color.ink} size="small" />
        ) : (
          <>
            <Icon name="uploadFile" size={18} color={color.ink} />
            <Text style={styles.restoreFileLabel}>Restore file</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginBottom: space.section },
  backUpNow: { flex: 1, height: 50, borderRadius: radius.field, backgroundColor: color.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  backUpNowLabel: { fontFamily: font.eyebrow, fontSize: 13.5, color: color.onPrimary },
  locked: { opacity: 0.45 },
  restoreFile: { flex: 1, height: 50, borderRadius: radius.field, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  restoreFileLabel: { fontFamily: font.eyebrow, fontSize: 13.5, color: color.ink },
});
