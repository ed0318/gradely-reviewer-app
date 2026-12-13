import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { AuthScreen } from '@/components/AuthScreen';
import { signOutOfAccount } from '@/features/account/actions';
import { HandoverCodeStep } from '@/features/handover/components/HandoverCodeStep';
import { HandoverConfirmStep } from '@/features/handover/components/HandoverConfirmStep';
import { HandoverEraseStep } from '@/features/handover/components/HandoverEraseStep';
import { useHandoverFlow } from '@/features/handover/useHandoverFlow';
import { useAccount } from '@/state/AccountProvider';
import { color, font } from '@/theme/theme';

const STEP_NUMBERS = { confirm: 1, code: 2, erase: 3 } as const;

/** Mockup 16, 16b, 16c: another person's reviewers are on this phone. */
export default function HandoverScreen() {
  const { session } = useAccount();
  if (session.kind !== 'handover') return null;
  return <HandoverFlow account={session.account} owner={session.owner} />;
}

function HandoverFlow({ account, owner }: { account: Parameters<typeof useHandoverFlow>[0]; owner: Parameters<typeof useHandoverFlow>[1] }) {
  const flow = useHandoverFlow(account, owner);
  // Signing out leaves everything as it was; the session change brings sign-in back.
  const [isSigningOut, setIsSigningOut] = useState(false);
  const signOut = () => {
    setIsSigningOut(true);
    void signOutOfAccount().catch(() => setIsSigningOut(false));
  };
  const isLocked = flow.isBusy || isSigningOut;

  return (
    <AuthScreen
      footer={
        <>
          {flow.step === 'confirm' && <Button label={`Send code to ${flow.ownerFirstName}`} onPress={flow.sendCode} isBusy={flow.isBusy} isDisabled={!flow.canSendCode} />}
          {flow.step === 'code' && <Button label="Confirm code" onPress={flow.submitCode} isBusy={flow.isBusy} isDisabled={!flow.canSubmitCode} />}
          {flow.step === 'erase' && (
            <Button
              label={flow.backup.kind === 'failed' ? 'Erase anyway' : 'Erase and continue'}
              variant="destructive"
              onPress={flow.erase}
              isBusy={flow.isBusy}
              isDisabled={!flow.canErase}
            />
          )}
          <Button label="Sign out" variant="quiet" onPress={signOut} isBusy={isSigningOut} isDisabled={isLocked} />
        </>
      }
    >
      {/* AuthScreen leaves spacing to its page; gradely-app's hand-over puts 12 between every block. */}
      <View style={styles.blocks}>
        <Text style={styles.stepLabel}>STEP {STEP_NUMBERS[flow.step]} OF 3</Text>
        {flow.step === 'confirm' && <HandoverConfirmStep flow={flow} owner={owner} />}
        {flow.step === 'code' && <HandoverCodeStep flow={flow} owner={owner} />}
        {flow.step === 'erase' && <HandoverEraseStep flow={flow} owner={owner} />}
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: 12 },
  stepLabel: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
});
