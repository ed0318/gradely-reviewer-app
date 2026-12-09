/** A calendar day in the phone's time zone, as 'YYYY-MM-DD'. */
export type LocalDay = string;

export type DailyReminder = { isOn: boolean; hour: number; minute: number; notificationId: string | null };

export type StudySettings = {
  examDate: LocalDay | null;
  dailyGoal: number | null;
  isStreakShown: boolean;
  reminder: DailyReminder;
};

/** What a student studied on one day: exam items finished and flashcards marked. */
export type StudyDay = { examItems: number; cards: number };

export type FlashcardDeckPrefs = { order: 'in_order' | 'shuffled'; subset: 'all' | 'still_learning' };

export type FlashcardState = { knownIds: Set<string>; prefs: FlashcardDeckPrefs };
