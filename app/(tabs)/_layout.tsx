import React from 'react';
import { Tabs } from 'expo-router/js-tabs';
import { InTabs } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { useSeedDummyExams } from '@/db/dev/useSeedDummyExams';
import { useSeedDummyProgress } from '@/db/dev/useSeedDummyProgress';
import { useSeedDummyTopics } from '@/db/dev/useSeedDummyTopics';
import { usePointsHousekeeping } from '@/features/points/hooks/usePointsHousekeeping';
import { useExamHousekeeping } from '@/features/exams/hooks/useExamHousekeeping';
import { NoticesHost } from '@/features/notices/NoticesHost';
import { useBackupHousekeeping } from '@/features/backup/hooks/useBackupHousekeeping';

/** gradely-app's tabs: its own bar, and Settings opened from the picture in each tab's header. */
export default function TabsLayout() {
  // Development with the dummy API only: puts dummy topics on the phone. Remove all three with src/db/dev.
  useSeedDummyTopics();
  useSeedDummyExams();
  useSeedDummyProgress();
  useExamHousekeeping();
  usePointsHousekeeping();
  useBackupHousekeeping();
  return (
    // `InTabs` tells `Screen` it is a tab, so it leaves the bottom inset to the tab bar.
    <InTabs.Provider value>
      <NoticesHost />
      <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, freezeOnBlur: true }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="topics" />
        <Tabs.Screen name="exams" />
        <Tabs.Screen name="progress" />
        <Tabs.Screen name="points" />
      </Tabs>
    </InTabs.Provider>
  );
}
