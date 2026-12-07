import React, { useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import { color } from '@/theme/theme';
import { ACTIVE_THEME } from '@/theme/seasons';
import { InSeasonHeaderContext } from './InSeasonHeaderContext';
import { SeasonHeaderBackdrop } from './SeasonHeaderBackdrop';
import { useHeaderStatusBar } from './useHeaderStatusBar';

/**
 * One header for a pushed screen that draws more than a back bar: the bar and
 * the title block under it, on the season's header colour with the band behind
 * both (the class record, student profile, Settings). It adds no height of its
 * own, so the page keeps the space it has today.
 *
 * What goes inside reads `color.headerInk` and `color.headerInkMuted` for its
 * text. `clearRight` leaves the band's right-hand ornaments out, for a header
 * with controls there. In the classic book this renders its children and nothing else.
 */
export function SeasonHeaderBlock({ children, clearRight = false }: { children: React.ReactNode; clearRight?: boolean }) {
  const inside = useContext(InSeasonHeaderContext);
  const themed = ACTIVE_THEME !== 'classic';
  useHeaderStatusBar(themed && !inside);
  if (!themed || inside) return <>{children}</>;
  return (
    <InSeasonHeaderContext.Provider value>
      <View style={styles.block}>
        <SeasonHeaderBackdrop tall clearRight={clearRight} />
        {children}
      </View>
    </InSeasonHeaderContext.Provider>
  );
}

const styles = StyleSheet.create({
  // The small gap below is the page's, as the tab header has: the content never touches the edge.
  block: { backgroundColor: color.headerBg, borderBottomWidth: 1, borderBottomColor: color.headerEdge, marginBottom: 8 },
});
