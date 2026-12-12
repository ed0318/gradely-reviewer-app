import React from 'react';
import { Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { TourTarget } from '@/features/tour/TourTarget';
import { resolvePhotoUri } from '@/features/account/profilePhoto';
import { buildInitials } from '@/lib/personName';
import { useSignedInSession } from '@/state/AccountProvider';
import { Avatar } from './Avatar';
import { ACCOUNT_HIT_SLOP } from './touchSlop';

/**
 * The person's own picture at the top right of every tab: the way to Settings,
 * as in gradely-app. Settings is not a tab.
 */
export function AccountButton({ size = 40 }: { size?: number }) {
  const router = useRouter();
  const { profile } = useSignedInSession();
  return (
    <TourTarget id="header.account" hitSlop={ACCOUNT_HIT_SLOP}>
      <Pressable
        onPress={() => router.push('/settings')}
        hitSlop={ACCOUNT_HIT_SLOP}
        style={({ pressed }) => pressed && { opacity: 0.6 }}
        accessibilityRole="button"
        accessibilityLabel="Open settings"
      >
        <Avatar uri={resolvePhotoUri(profile.photoPath) ?? undefined} initials={buildInitials(profile.firstName, profile.lastName)} size={size} />
      </Pressable>
    </TourTarget>
  );
}
