import { useAccount, useSignedInSession } from '@/state/AccountProvider';

/** The signed-in person's User ID: from the phone's snapshot (works offline), else the latest `/me`; null until either has it. */
export function useOwnUserId(): string | null {
  const { account } = useSignedInSession();
  const { serverAccount } = useAccount();
  return account.publicId ?? serverAccount?.publicId ?? null;
}
