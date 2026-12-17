/** The shapes repositories read and write. Times are epoch milliseconds; points are integer units. */

export const QUESTION_TYPES = ['multiple', 'truefalse', 'identification', 'essay'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export type DirectionsMode = 'template' | 'custom' | 'none';
export type TopicSource = 'own' | 'marketplace';
/**
 * `charging`: saved, and waiting for the server to take the points. It is not an exam yet.
 * `unconfirmed`: the server answered `idempotency_key_reused`, so whether the points were
 * taken is unknown. Terminal: never retried or settled, and never an exam (no questions).
 */
export type AttemptStatus = 'charging' | 'unconfirmed' | 'scheduled' | 'ready' | 'in_progress' | 'finished';

export type Topic = {
  id: string;
  title: string;
  subjectLabel: string | null;
  generalDirections: string;
  source: TopicSource;
  sourceRef: string | null;
  createdAt: number;
  updatedAt: number;
  /** The bundled template it was imported from (`'hs-mathematics'`); null for the person's own topic. A topic with one cannot be deleted. */
  templateId: string | null;
};

/** A topic the person makes. Only `importTemplateItems` makes a template topic, so a new topic never carries `templateId`. */
export type NewTopic = Omit<Topic, 'templateId'>;

export type TopicListItem = Pick<Topic, 'id' | 'title' | 'subjectLabel' | 'updatedAt'> & { questionCount: number };

export type SectionDirection = { questionType: QuestionType; mode: DirectionsMode; text: string };

/** One option of a multiple-choice question. The letter comes from its place in the list. */
export type QuestionChoice = { id: string; choiceText: string; isCorrect: boolean };

type QuestionBase = {
  id: string;
  topicId: string;
  question: string;
  point: number;
  sortingOrder: number;
  /**
   * The template item it was copied from (`'hs-math-0042'`): such a question is locked (no edit, no delete).
   * Absent on the person's own questions. Reads set it only for a template copy; the writes of the person's own
   * questions ignore it (only `importTemplateItems` stores one), so a copy of a locked question saved as new is
   * the person's own.
   */
  templateItemId?: string;
};

export type TopicQuestion = QuestionBase &
  (
    | { type: 'multiple'; choices: QuestionChoice[] }
    | { type: 'truefalse'; answerIsTrue: boolean }
    | { type: 'identification'; answer: string }
    | { type: 'essay'; answerGuide: string | null; lines: number }
  );

export type Exam = {
  id: string;
  /** Null once the topic is deleted: the exam and its attempts stay. */
  topicId: string | null;
  name: string;
  itemCount: number;
  shuffleQuestions: boolean;
  shuffleChoices: boolean;
  createdAt: number;
};

export type ExamAttempt = {
  id: string;
  examId: string;
  attemptNumber: number;
  /** The idempotency key the server charged under. */
  chargeId: string;
  unitsCharged: number;
  scheduledAt: number | null;
  remindMinutesBefore: number | null;
  notificationId: string | null;
  startedAt: number | null;
  finishedAt: number | null;
  score: number | null;
  totalPoints: number | null;
  status: AttemptStatus;
  /** A retake copies its questions from this attempt. Null: they come from the topic. */
  sourceAttemptId: string | null;
  /** Only the questions the source attempt got wrong. */
  onlyMissed: boolean;
  /** Index of the question on screen, so a killed exam resumes there. */
  currentPosition: number;
  /** Time taken in seconds, paused while the app is away. */
  elapsedSeconds: number;
  /** Epoch ms the charge request was first sent under `chargeId`. Null: never sent, so the amount may still change. */
  chargeAttemptedAt: number | null;
};

/** A choice as it was shown in the attempt, in shown order. */
export type AttemptChoice = { choiceText: string; isCorrect: boolean };

/** A question copied into an attempt, so editing or deleting the topic never changes it. */
export type AttemptQuestion = {
  id: string;
  attemptId: string;
  position: number;
  type: QuestionType;
  question: string;
  point: number;
  /** identification: the accepted answer; truefalse: 'true' or 'false'; essay: the answer guide; multiple: null. */
  answer: string | null;
  /** multiple only, in the order shown. */
  choices: AttemptChoice[] | null;
};

export type AttemptAnswer = {
  id: string;
  attemptQuestionId: string;
  givenAnswer: string | null;
  /** Null until an essay is self-marked. */
  isCorrect: boolean | null;
  /** The "come back to this" mark. */
  isFlagged: boolean;
};

export type Profile = {
  accountId: string;
  email: string;
  firstName: string;
  lastName: string;
  photoPath: string | null;
  /** The PSGC code of the person's city or municipality; null until one is picked. The names come from `src/data/places`. */
  placeCode: string | null;
};

export type Settings = {
  lowPointsAlertOn: boolean;
  lowPointsThresholdUnits: number;
  lowPointsAlerted: boolean;
  balanceUnitsCache: number | null;
  balanceCheckedAt: number | null;
  /** The last sendable amount the server reported, for the Points tab offline. */
  sendableUnitsCache: number | null;
  /** Epoch ms when the "earn points with ads" explainer was accepted; null until then. */
  adExplainerAcceptedAt: number | null;
};

/** What a notice in Notifications is about. `notices.kind` holds exactly these. */
export type NoticeKind = 'study' | 'exam' | 'low_points' | 'points_received' | 'points_taken_back';

/** One row of Notifications, as the list shows it. `fireAt` is when it rang (epoch ms); `isRead` is false while it keeps its dot. */
export type NoticeRecord = { id: string; kind: NoticeKind; title: string; body: string; url: string; fireAt: number; isRead: boolean };

/** A notice to log. `fireAt` later than now: still to come. `readAt` null: unread. */
export type NewNotice = { id: string; kind: NoticeKind; title: string; body: string; url: string; fireAt: number; readAt: number | null };

/** One page of a list read with LIMIT/OFFSET. */
export type PageRequest = { limit: number; offset: number };

export type AutoBackupFrequency = 'daily' | 'weekly' | 'monthly';

/** The automatic backup. `lastRunAt` is when one last landed, epoch ms; null until the first. */
export type AutoBackupSetting = { isEnabled: boolean; frequency: AutoBackupFrequency; lastRunAt: number | null };

/** The Google account backups upload to (Android). `folderId` is null until the first upload makes the folder. */
export type DriveLink = { email: string; folderId: string | null; connectedAt: number };
