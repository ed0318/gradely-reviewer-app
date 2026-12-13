import { describe, expect, it, vi } from 'vitest';
import appConfig from '../../../../app.json';

/**
 * U-12: What's new opens with no loading or network, names the installed version (app.json) in its eyebrow, and shows
 * 1.1 then 1.0 as cards with the version left and the day right (none for 1.0, whose day is not recorded).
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

describe("the What's new screen", () => {
  const tree = WhatsNewScreen() as unknown;

  it('eyebrow and title name the installed version from app.json', () => {
    expect(allNamed(tree, 'PushedScreenHeader')[0].props).toMatchObject({ backLabel: 'Settings', eyebrow: `GRADELY REVIEWER · v${appConfig.expo.version}`, title: "What's new" });
  });

  it('one card per release, newest first, and no empty note', () => {
    expect(allNamed(tree, 'ReleaseCard').map((card) => (card.props.release as { version: string }).version)).toEqual(['1.1', '1.0']);
    expect(allNamed(tree, 'InfoNote')).toHaveLength(0);
  });

  it('a card shows "Version 1.1" and "13 Dec 2026", then each note as a bullet', () => {
    const texts = textsIn(callComponent(ReleaseCard, { release: RELEASES[0] }));
    expect(texts.slice(0, 2)).toEqual(['Version 1.1', '13 Dec 2026']);
    expect(texts.filter((text) => text === '•')).toHaveLength(RELEASES[0].notes.length);
  });

  it('the 1.0 card shows its version and no date', () => {
    const texts = textsIn(callComponent(ReleaseCard, { release: RELEASES[1] }));
    expect(texts[0]).toBe('Version 1.0');
    expect(texts[1]).toBe('•');
  });

  it('the 1.1 notes are the 5b final copy, word for word', () => {
    expect(RELEASES[0].notes).toEqual([
      'Take the tour and a step-by-step guide, to learn every part of the app. Find them in Settings.',
      'Pick your city when you set up. You can change it any time in Profile.',
      'Weak spots in Progress shows your weakest topic and the type of question you miss most.',
      'Points history shows refunds, and a balance below zero if a refund takes points back.',
      'New in Settings: Data summary, FAQ, Fix a problem and Send feedback.',
      'Sign-up asks you to confirm that you are 16 or older.',
      "Screens fit large text better, and Add question stays above your phone's buttons.",
      'Empty Topics and Exams tabs show one New button. Results no longer has a delete button: delete an exam from its ⋮ menu.',
    ]);
  });
});
