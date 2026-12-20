import { describe, expect, it, vi } from 'vitest';
import appConfig from '../../../../app.json';

/**
 * U-12: What's new opens with no loading or network, names the installed version (app.json) in its eyebrow, and shows
 * the single 1.0 launch card with the version left and the day right (none until a release day is recorded).
 */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/features/account/hooks/useRequiredUpdate', async () => ({ INSTALLED_APP_VERSION: (await import('../../../../app.json')).default.expo.version }));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { default: WhatsNewScreen } = await import('../../../../app/settings/whats-new');
const { ReleaseCard } = await import('../components/ReleaseCard');
const { RELEASES } = await import('../releases');

const releaseFor = (version: string) => {
  const release = RELEASES.find((candidate) => candidate.version === version);
  if (release === undefined) throw new Error(`No release ${version} in RELEASES`);
  return release;
};

describe("the What's new screen", () => {
  const tree = WhatsNewScreen() as unknown;

  it('eyebrow and title name the installed version from app.json', () => {
    expect(allNamed(tree, 'PushedScreenHeader')[0].props).toMatchObject({ backLabel: 'Settings', eyebrow: `GRADELY REVIEWER · v${appConfig.expo.version}`, title: "What's new" });
  });

  it('one card, the 1.0 launch, and no empty note', () => {
    expect(allNamed(tree, 'ReleaseCard').map((card) => (card.props.release as { version: string }).version)).toEqual(['1.0']);
    expect(allNamed(tree, 'InfoNote')).toHaveLength(0);
  });

  it('the 1.0 card shows "Version 1.0" with no date until release day, then its seventeen notes as bullets, word for word', () => {
    const texts = textsIn(callComponent(ReleaseCard, { release: releaseFor('1.0') }));
    expect(texts).toEqual([
      'Version 1.0',
      '•',
      'Write your own topics and questions: multiple choice, true or false, identification and essay.',
      '•',
      'Choose your education level when you set up. It decides which templates you can import. You can change it later in Settings for 50 points. Your topics, questions, exams and progress stay.',
      '•',
      'Import questions from an Excel sheet, or export a topic to one.',
      '•',
      'Study with flashcards. They work without internet.',
      '•',
      'Make an exam from a topic. Each item costs 0.25 points. Before points are used to make, schedule or retake an exam, the app asks Yes or No.',
      '•',
      'Take exams, see your score and retake the items you missed. Results has Flashcards and Progress for the topic you just took.',
      '•',
      'After you submit, the app shows Checking your answers for 3 seconds. A score of 75% or more passes and shows confetti, unless an essay is still waiting to be marked.',
      '•',
      "Home shows one next step and a strip with today's items and your last score.",
      '•',
      'Daily inspiration shows a short motivational quote when you open the app. In Settings, under Notifications, Show it lets you pick Every time or Once a day. The quote changes every 12 hours. See the current quote opens it any time.',
      '•',
      'Progress shows TODAY and RECENT SCORES, where you can set a daily goal or exam date. Weak spots shows your weakest topic and the type of question you miss most.',
      '•',
      'Play music while you take an exam: songs from your phone, links to audio files, or four bright built-in piano pieces by Bach. Music starts on with one built-in piece. Change it in Settings, under Music.',
      '•',
      'Settings has the tour, a step-by-step guide, Data summary, FAQ, Fix a problem and Send feedback.',
      '•',
      'Buy points in the app. Points are not real money. If you are under 13, ask a parent first. Back up your topics to restore them on a new phone.',
      '•',
      'Gradely Reviewer is for ages 11 and up. Ages 11 and 12 need a parent or guardian to agree.',
      '•',
      'Exam questions are easier to read. Each question sits on a white card in lighter, calmer text, and the answer buttons have clearer edges.',
      '•',
      'Import questions from templates into any topic. Pick a subject for your level, or LET, CSE, Nursing or CPA for board exams, then tick a whole set or only the questions you want. They are practice questions written by Gradely. Check the answers: you can edit or delete any of them.',
      '•',
      'Look through the templates for your level, with their answers, in Settings, under From Gradely, Question templates.',
    ]);
  });
});
