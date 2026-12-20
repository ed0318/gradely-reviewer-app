import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LEVEL_WORDS } from '@/features/educationLevel/levelWords';
import { buildFaqSections } from '@/features/faq/faqEntries';

/**
 * QA, templates import spec: guards that read the source, so a later change cannot bring the old wording or the old columns back.
 * - AC12: `grep -rniE "<the old feature name>" src app scripts` finds nothing, and no text says topics are added automatically.
 *   The pattern is built from parts here, so this file does not match the spec's own grep.
 * - AC16: no text says a level change resets, erases or deletes anything.
 * - AC18: no product code outside migrations reads or writes `template_item_id` or `template_id` (comments aside).
 */
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const OLD_NAME = new RegExp(['ready', 'made', '|', 'ready', '_', 'made'].join(''), 'i');

function listFiles(folder: string, keep: (name: string) => boolean, skipTests: boolean): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      if (name === 'node_modules') return [];
      if (skipTests && (name === '__tests__' || name === 'testing')) return [];
      return listFiles(path, keep, skipTests);
    }
    return keep(name) ? [path] : [];
  });
}
const isSource = (name: string) => /\.(tsx?|mjs|js|json)$/.test(name);
const isProductCode = (name: string) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name);

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}
/** String literals and JSX text: what a person can see or hear. */
function findUserText(source: string): string[] {
  const code = stripComments(source).replace(/console\.(warn|error|log|info)\([^;]*\);?/g, '');
  return [...(code.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? []), ...(code.match(/>[^<>{}]+</g) ?? [])];
}
const productFiles = () => ['app', 'src'].flatMap((folder) => listFiles(join(ROOT, folder), isProductCode, true));

describe('the removed automatic topics stay removed (AC12)', () => {
  it('no file in src, app or scripts (tests included) names the old feature', () => {
    const offenders = ['src', 'app', 'scripts']
      .flatMap((folder) => listFiles(join(ROOT, folder), isSource, false))
      .filter((file) => OLD_NAME.test(readFileSync(file, 'utf8')))
      .map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });

  it('no text a person sees says topics are added automatically', () => {
    // Only text about topics: "The letters A, B, C are added for you" (the Excel guide) is about columns, and is fine.
    const SAYS_AUTOMATIC = /automatically|added for you|ready-made/i;
    const isAboutTopics = (text: string) => /\btopics?\b/i.test(text) && SAYS_AUTOMATIC.test(text);
    const offenders = productFiles().flatMap((file) => findUserText(readFileSync(file, 'utf8')).filter(isAboutTopics).map((text) => `${relative(ROOT, file)}: ${text.slice(0, 80)}`));
    expect(offenders).toEqual([]);
  });
});

describe('a level change keeps everything, and says so (AC16)', () => {
  const SAYS_ERASE = /\b(reset|resets|erase|erases|erased|wipe|wipes|wiped|start over|starts over|from scratch)\b/i;

  it('no text that names the level says it resets or erases anything', () => {
    const offenders = productFiles().flatMap((file) =>
      findUserText(readFileSync(file, 'utf8'))
        .filter((text) => /\blevel\b/i.test(text) && (SAYS_ERASE.test(text) || /cannot be undone|can't be undone|back up first/i.test(text)))
        .map((text) => `${relative(ROOT, file)}: ${text.slice(0, 80)}`),
    );
    expect(offenders).toEqual([]);
  });

  it('the level change words are the spec copy: what stays, the price, and no refund', () => {
    expect(LEVEL_WORDS.rowHint(200)).toBe('Changing your level changes your templates. It costs 50 points.');
    expect(LEVEL_WORDS.askBody(200)).toBe('This changes which templates you can import. Your topics, questions, exams and progress stay. It costs 50 points.');
    expect(LEVEL_WORDS.pointsNotReturned).toBe('The points are not given back.');
    const every = Object.values(LEVEL_WORDS).map((word) => (typeof word === 'function' ? (word as (units: number, other?: number | null) => string)(200, 100) : word));
    for (const text of every) expect(text).not.toMatch(SAYS_ERASE);
  });

  it('the FAQ and the setup note say the same', () => {
    const faq = buildFaqSections(false).flatMap((section) => section.entries);
    expect(faq.find((entry) => entry.q === 'What happens if I change my education level?')?.a).toBe(
      'The templates change to the ones for your new level. Your topics, questions, exams and progress stay, including questions you imported before. Changing it costs 50 points, and the points are not given back. Restoring a backup does not change your level.',
    );
    const step = readFileSync(join(ROOT, 'src/features/account/components/onboarding/OnboardingLevelStep.tsx'), 'utf8');
    expect(step).toContain('Pick one to continue. It decides which question templates you can import.');
    expect(step).toContain('Your level is saved to your account. You can change it later in Settings for 50 points.');
  });

  it('would catch one (the check itself works)', () => {
    const sample = `const note = 'Changing your level erases your topics.';\n// a level reset comment is fine`;
    expect(findUserText(sample).filter((text) => /\blevel\b/i.test(text) && SAYS_ERASE.test(text))).toEqual(["'Changing your level erases your topics.'"]);
  });
});

describe('no product code uses the template columns (AC18)', () => {
  it('outside src/db/migrations, no code (comments aside) names template_item_id or template_id', () => {
    const offenders = productFiles()
      .filter((file) => !relative(ROOT, file).startsWith(join('src', 'db', 'migrations')))
      .filter((file) => /\btemplate_(item_)?id\b/.test(stripComments(readFileSync(file, 'utf8'))))
      .map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });
});

describe('the FAQ entries of the spec (AC21 and the Copy table)', () => {
  const faq = buildFaqSections(false).flatMap((section) => section.entries);
  const questions = faq.map((entry) => entry.q);

  it('keeps the template entries in the spec order: cost, then sharing, then wrong answer, deleted question, level change', () => {
    const order = ['What are question templates?', 'Do templates cost points?', 'How do I share a topic with another reviewee?', 'A template answer looks wrong. What do I do?', 'I deleted an imported question. Can I get it back?', 'What happens if I change my education level?'];
    expect(order.map((question) => questions.indexOf(question))).toEqual(order.map((_q, index) => questions.indexOf(order[0]) + index));
  });

  it('says how to share a topic, ending with the duplicate line (AC21, Addendum D)', () => {
    expect(faq.find((entry) => entry.q === 'How do I share a topic with another reviewee?')?.a).toBe(
      'Open the topic, tap ⋮, then Export questions to Excel, and send the file in any app. The file holds the questions, answers and points, but not your name or your scores. The other person saves the file, creates a topic in the Reviewer, taps Import from Excel and picks it. It is free for both of you. You can share questions from templates with other reviewees. Share other questions only if you wrote them or have the right to. Questions already in the topic are skipped.',
    );
  });

  it('says templates are free and a topic holds up to 100 (Addendum E)', () => {
    expect(faq.find((entry) => entry.q === 'Do templates cost points?')?.a).toBe(
      'No. Importing them, studying them with flashcards and editing them are free. Making an exam costs 0.25 points for each item, the same as for your own questions. A topic holds up to 100 questions, and an exam uses all of them.',
    );
  });

  it('never says 500 questions, and never says there is no question bank', () => {
    const text = faq.map((entry) => `${entry.q} ${entry.a}`).join(' ');
    expect(text).not.toMatch(/\b500\b/);
    expect(text).not.toMatch(/no question bank/i);
    expect(text).toContain('Its question templates are practice questions written by Gradely, not actual exam questions.');
  });
});
