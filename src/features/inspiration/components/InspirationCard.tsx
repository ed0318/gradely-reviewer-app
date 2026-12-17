import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { color, font } from '@/theme/theme';
import { useDarkStatusBar } from '../hooks/useDarkStatusBar';
import { useInspirationFonts } from '../hooks/useInspirationFonts';
import { INSPIRATION_HILLS_XML, INSPIRATION_ORNAMENT_XML, INSPIRATION_SKY_XML } from '../inspirationArtXml';
import { INSPIRATION_EYEBROW, INSPIRATION_SETTINGS_LABEL } from '../inspirationWords';
import { InspirationArt } from './InspirationArt';
import { InspirationAuthorLine } from './InspirationAuthorLine';
import { InspirationButton } from './InspirationButton';
import { InspirationEntrance } from './InspirationEntrance';
import { InspirationFrame } from './InspirationFrame';
import { InspirationHeroText } from './InspirationHeroText';
import { InspirationLogo } from './InspirationLogo';
import { InspirationQuoteMark } from './InspirationQuoteMark';

type Props = { text: string; author?: string | null; onContinue: () => void; onOpenSettings: () => void };

/**
 * The daily inspiration, full screen: a sun over the top, soft hills at the bottom, the quote (with its author, when
 * it has one) in the middle, the app logo small in the corner and one button. Purely presentational (it knows nothing
 * of when it shows). It draws nothing until the quote's font is ready, see `useInspirationFonts`.
 */
export function InspirationCard({ text, author, onContinue, onOpenSettings }: Props) {
  const { isReady, quoteFamily } = useInspirationFonts();
  useDarkStatusBar();
  const { top } = useSafeAreaInsets();
  if (!isReady) return null;

  return (
    <InspirationFrame
      behind={
        <>
          <InspirationEntrance delayMs={0} durationMs={700} fromY={24} style={StyleSheet.absoluteFill}>
            <InspirationArt xml={INSPIRATION_SKY_XML} fileWidth={390} fileHeight={420} edge={{ top: 0 }} />
          </InspirationEntrance>
          <InspirationEntrance delayMs={500} durationMs={300} style={StyleSheet.absoluteFill}>
            <InspirationArt xml={INSPIRATION_HILLS_XML} fileWidth={390} fileHeight={150} edge={{ bottom: 0 }} />
          </InspirationEntrance>
        </>
      }
      overlay={
        <InspirationEntrance delayMs={500} durationMs={300} style={[styles.logo, { top: top + 12 }]}>
          <InspirationLogo size={36} />
        </InspirationEntrance>
      }
      link={
        <Pressable onPress={onOpenSettings} hitSlop={8} style={styles.settingsLink} accessibilityRole="button" accessibilityLabel={INSPIRATION_SETTINGS_LABEL}>
          <Text maxFontSizeMultiplier={1.3} style={styles.settingsLabel}>
            {INSPIRATION_SETTINGS_LABEL}
          </Text>
        </Pressable>
      }
      button={
        <InspirationEntrance delayMs={500} durationMs={300}>
          <InspirationButton onPress={onContinue} />
        </InspirationEntrance>
      }
    >
      <InspirationEntrance delayMs={250} durationMs={450} fromY={10} style={styles.centered}>
        {/* Hidden from screen readers so the quote is read first. */}
        <Text maxFontSizeMultiplier={1.3} style={styles.label} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {INSPIRATION_EYEBROW}
        </Text>
        <View style={styles.quoteMark}>
          <InspirationQuoteMark />
        </View>
        <View style={styles.quoteText}>
          <InspirationHeroText text={text} fontFamily={quoteFamily} />
        </View>
      </InspirationEntrance>
      <InspirationEntrance delayMs={450} durationMs={350} style={styles.footer}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <SvgXml xml={INSPIRATION_ORNAMENT_XML} width={44} height={22} />
        </View>
        <InspirationAuthorLine author={author} />
      </InspirationEntrance>
    </InspirationFrame>
  );
}

const styles = StyleSheet.create({
  logo: { position: 'absolute', left: 24 },
  centered: { alignItems: 'center' },
  label: { fontFamily: font.eyebrow, fontSize: 11, lineHeight: 14, letterSpacing: 1.8, color: color.clay },
  quoteMark: { marginTop: 16 },
  quoteText: { marginTop: 12 },
  footer: { alignItems: 'center', marginTop: 22 },
  settingsLink: { minHeight: 44, justifyContent: 'center' },
  settingsLabel: { fontFamily: font.ui, fontSize: 13, color: color.inkMuted },
});
