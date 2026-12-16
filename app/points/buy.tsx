import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { InfoNote } from '@/components/InfoNote';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { AskParentBeforeBuying } from '@/features/points/components/AskParentBeforeBuying';
import { BuyPacksSkeleton } from '@/features/points/components/BuyPacksSkeleton';
import { BuyPointsFooter } from '@/features/points/components/BuyPointsFooter';
import { DummyStoreSheet } from '@/features/points/components/DummyStoreSheet';
import { ItemsCalculator } from '@/features/points/components/ItemsCalculator';
import { BelowZeroBuyNote } from '@/features/points/components/BelowZeroBuyNote';
import { PackOption } from '@/features/points/components/PackOption';
import { PointsNotMoneyNote } from '@/features/points/components/PointsNotMoneyNote';
import { PurchaseResultNote } from '@/features/points/components/PurchaseResultNote';
import { formatPesos } from '@/features/points/pointCalculator';
import { describeStillFailingNote } from '@/features/points/retryPhase';
import { useBuyPoints } from '@/features/points/hooks/useBuyPoints';
import { describeBalanceSpoken, isBalanceBelowZero } from '@/features/points/refundWords';
import { formatPoints } from '@/lib/pointUnits';
import { useAccount } from '@/state/AccountProvider';
import { usePoints } from '@/state/PointsProvider';
import { color, font, space } from '@/theme/theme';

/** Each phone names only its own store: the App Store does not accept an app that names another platform's. */
const PAID_THROUGH = Platform.OS === 'ios' ? 'Paid through the App Store. Needs internet.' : 'Paid through Google Play. Needs internet.';

/**
 * Buy points (mockup 9), opened from the Points tab: the packs from the
 * server, the items → points calculator, and Buy. The purchase is paid in the
 * store and added by the server; this screen only shows how it went.
 */
export default function BuyPointsScreen() {
  const router = useRouter();
  const buy = useBuyPoints();
  // Under 13, or not yet known from the server: a parent is asked about first, on every visit (nothing is kept).
  const isUnder13 = useAccount().serverAccount?.isUnder13 ?? true;
  const [hasAskedParent, setHasAskedParent] = useState(false);
  const mustAskParent = isUnder13 && !hasAskedParent;
  const { sendableUnits } = usePoints();
  const { chosen, purchase } = buy;
  const isReady = buy.productsStatus === 'ready';
  const isWorking = purchase.kind === 'working';
  const canBuy = isReady && chosen !== null && buy.store !== null;
  // The result note sits at the top of the page: bring it into view when a purchase ends.
  const scrollRef = useRef<ScrollView>(null);
  useEffect(() => {
    if (purchase.kind !== 'idle' && purchase.kind !== 'working') scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [purchase.kind]);

  return (
    <Screen>
      <PushedScreenHeader backLabel="Back" eyebrow="POINTS" title="Buy points" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {mustAskParent && <AskParentBeforeBuying onContinue={() => setHasAskedParent(true)} onNotNow={router.back} />}
        {!mustAskParent && buy.productsStatus === 'loading' && <BuyPacksSkeleton />}
        {!mustAskParent && (buy.productsStatus === 'offline' || buy.productsStatus === 'error') && (
          <EmptyStateWithAction
            icon={buy.productsStatus === 'offline' ? 'wifi' : 'error'}
            title={buy.productsStatus === 'offline' ? "You're offline" : "Couldn't load the packs"}
            subtitle={buy.productsStatus === 'offline' ? 'Buying points needs the internet. Nothing was bought. Connect and try again.' : 'Something went wrong on our side. Try again in a moment.'}
            actionLabel="Try again"
            onAction={buy.retryProducts}
            isActionBusy={buy.productsRetryPhase === 'retrying'}
            note={describeStillFailingNote(buy.productsStatus, buy.productsRetryPhase)}
          />
        )}
        {!mustAskParent && isReady && (
          <>
            <ScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.balanceRow} accessible accessibilityLabel={buy.balanceUnits === null ? 'Balance unknown' : `Balance ${describeBalanceSpoken(buy.balanceUnits)}`}>
                <Text style={styles.balanceLabel}>BALANCE</Text>
                <Text style={[styles.balanceAmount, isBalanceBelowZero(buy.balanceUnits) && styles.balanceBelowZero]}>{buy.balanceUnits === null ? '–' : formatPoints(buy.balanceUnits)}</Text>
              </View>
              <PurchaseResultNote purchase={purchase} balanceUnits={buy.balanceUnits} sendableUnits={sendableUnits} onCheckAgain={buy.checkAgain} onDismiss={buy.dismissResult} />
              <BelowZeroBuyNote balanceUnits={buy.balanceUnits} />
              <Text style={styles.intro}>One-time purchase. No monthly subscription. Points pay for each exam and retake. Points you buy can be sent.</Text>
              <View accessibilityRole="radiogroup" accessibilityLabel="Point packs" style={styles.packs}>
                {buy.products.map((product) => (
                  <PackOption
                    key={product.storeProductId}
                    product={product}
                    isPicked={product.storeProductId === buy.pickedId}
                    isBestValue={product.storeProductId === buy.bestValueStoreProductId}
                    isDisabled={isWorking}
                    onPick={buy.pickProduct}
                  />
                ))}
              </View>
              <ItemsCalculator
                itemsText={buy.itemsText}
                pointsForItems={buy.pointsForItems}
                packPoints={chosen?.points ?? null}
                itemsInPack={buy.itemsInChosenPack}
                onChangeItemsText={buy.changeItemsText}
                onStep={buy.stepItemsBy}
              />
              {buy.store === null && <InfoNote icon="info" text="Buying points is not available in this version of the app yet." />}
            </ScrollView>
            <PointsNotMoneyNote />
            <BuyPointsFooter
              label={chosen ? `Buy ${chosen.points.toLocaleString('en-US')} points · ${formatPesos(chosen.priceCentavos)}` : 'Buy points'}
              isBusy={isWorking}
              isDisabled={!canBuy}
              note={PAID_THROUGH}
              onPress={buy.buy}
            />
          </>
        )}
      </KeyboardAvoidingView>
      {buy.store?.kind === 'dummy' && <DummyStoreSheet />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingBottom: 16, gap: 14 },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  balanceLabel: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted },
  balanceBelowZero: { color: color.rust },
  balanceAmount: { flex: 1, fontFamily: font.monoStrong, fontSize: 20, color: color.ink },
  intro: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 21, color: color.inkMuted },
  packs: { gap: 10 },
});
