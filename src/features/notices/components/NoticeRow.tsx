import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import type { NoticeRecord } from '@/db/records';
import { color, font, radius, space } from '@/theme/theme';
import { IOS, RIPPLE } from '@/theme/press';
import { NOTICE_TILES } from '../noticeTiles';
import { describeNoticeSpoken } from '../noticeWords';
import { HighlightedText } from './HighlightedText';

type Props = {
  notice: NoticeRecord;
  time: string;
  search: string;
  isFirst: boolean;
  isLast: boolean;
  onPress: (notice: NoticeRecord) => void;
};

/** One notification: a slice of its day's card (ruled sides, a line between rows, rounded where the card starts and ends). */
export const NoticeRow = React.memo(function NoticeRow({ notice, time, search, isFirst, isLast, onPress }: Props) {
  const tile = NOTICE_TILES[notice.kind];
  const isUnread = !notice.isRead;
  return (
    <Pressable
      onPress={() => onPress(notice)}
      android_ripple={RIPPLE}
      accessibilityRole="button"
      accessibilityLabel={describeNoticeSpoken(notice, time)}
      style={({ pressed }) => [styles.row, isFirst && styles.rowFirst, isLast && styles.rowLast, isUnread && styles.rowUnread, IOS && pressed && { backgroundColor: color.paper }]}
    >
      {/* White on an unread row, whose tint would otherwise swallow the tile. */}
      <View style={[styles.tile, { backgroundColor: isUnread ? color.surface : tile.bg }]}>
        <Icon name={tile.icon} size={17} color={tile.fg} />
      </View>
      <View style={styles.text}>
        <Text style={[styles.title, isUnread && styles.titleUnread]}>
          <HighlightedText text={notice.title} search={search} />
        </Text>
        <Text style={styles.body} numberOfLines={2}>
          <HighlightedText text={notice.body.replace(/\n/g, ' · ')} search={search} />
        </Text>
      </View>
      <View style={styles.side}>
        <Text style={styles.time}>{time}</Text>
        {isUnread && <View style={styles.dot} />}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginHorizontal: space.gutter,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: color.surface,
    borderColor: color.line,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  rowFirst: { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
  rowLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card, marginBottom: space.section },
  rowUnread: { backgroundColor: color.primaryTint },
  tile: { width: 34, height: 34, borderRadius: radius.tile, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.ui, fontSize: 14, color: color.ink, lineHeight: 19 },
  titleUnread: { fontFamily: font.uiBold },
  body: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2, lineHeight: 18 },
  side: { alignItems: 'flex-end', gap: 8 },
  time: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.primary },
});
