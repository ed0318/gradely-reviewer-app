import React from 'react';
import { useRouter } from 'expo-router';
import { INSTALLED_APP_VERSION } from '@/features/account/hooks/useRequiredUpdate';
import { SettingsSection } from './SettingsSection';

/** gradely-app's App group: What's new, valued with the installed version (the version no longer sits under Logout). */
export function AppSection() {
  const router = useRouter();
  return (
    <SettingsSection
      icon="settings"
      title="App"
      summary={`What's new · v${INSTALLED_APP_VERSION}`}
      rows={[
        {
          icon: 'info',
          label: "What's new",
          value: `v${INSTALLED_APP_VERSION}`,
          spokenLabel: `What's new, version ${INSTALLED_APP_VERSION}`,
          onPress: () => router.push('/settings/whats-new'),
        },
      ]}
    />
  );
}
