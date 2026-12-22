import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * reviewer-adults-only AC7 and AC22, read from the source so a new screen cannot slip past them: every string and JSX
 * text in `app/` and `src/`, tests, development seeds and question content aside. Comments are not strings, so a note
 * that names the old rule is not a finding here; the Goal's grep below covers those.
 */

const ROOT = join(__dirname, '../../../..');
const SKIPPED = /__tests__|src\/testing|src\/db\/(dev|testing)|src\/data\//;

function listSources(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (SKIPPED.test(relative(ROOT, path))) return [];
    if (statSync(path).isDirectory()) return listSources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

type Words = { file: string; text: string };

function readWords(path: string): Words[] {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const words: Words[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const text = node.text.replace(/\s+/g, ' ').trim();
      if (text) words.push({ file: relative(ROOT, path), text });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return words;
}

const files = [...listSources(join(ROOT, 'app')), ...listSources(join(ROOT, 'src'))];
const words = files.flatMap(readWords);

describe('the words of the app', () => {
  it('reads every screen (the scan is not empty)', () => {
    expect(files.length).toBeGreaterThan(300);
    expect(words.some(({ file, text }) => file === 'app/points/buy.tsx' && text === 'Buy points')).toBe(true);
  });

  it('never ask an age, a birthday or a guardian, and never name an under-age rule', () => {
    const removed = /birth ?(month|year|day|date)|date of birth|guardian|\bages? 1\d|\baged 1\d|under[- ]?1[1368]\b|11 or 12|11 and up|1[1367]\+|ask (a|your) parent|how old|old enough|made for children|\bminors?\b/i;
    expect(words.filter(({ text }) => removed.test(text))).toEqual([]);
  });

  it('speak of adults, parents and children only in the approved sentences (legal file section 9.3)', () => {
    // SQL and Google Drive's own query word are not shown; template subjects ("Maternal and Child Nursing") are content.
    const shown = words.filter(({ file }) => !/^src\/(db|features\/(templates|backup))\//.test(file));
    const audience = shown.filter(({ text }) => /\b(adults?|parents?|child(ren)?|kids?|1[1-8] or older)\b/i.test(text));
    const FAQ = 'src/features/faq/faqEntries.ts';

    expect(audience.map(({ file }) => file).sort()).toEqual([
      'src/features/account/components/LegalNote.tsx',
      'src/features/account/components/SignUpAgeNote.tsx',
      FAQ,
      FAQ,
      FAQ,
      'src/features/whatsNew/releases.ts',
    ]);
    const all = audience.map(({ text }) => text).join('\n');
    expect(all).toContain("By signing up, you confirm you're 18 or older and agree to the");
    expect(all).toContain("By continuing, you confirm you're 18 or older and agree to the");
    expect(all).toContain('You are responsible for what happens under your account, including when your child uses it.');
    expect(all).toContain('The ads are not based on your interests. They are for you to watch, not your child.');
    expect(all).toContain('Gradely Reviewer is for people 18 or older, including parents who review with their children.');
  });
});

describe("the Goal's grep (AC22)", () => {
  it('finds only the D1 constant, the ads SDK\'s own option name and SeasonPageBand', () => {
    const pattern = /birth_?(year|month)|birthYear|birthMonth|guardian|under ?11|under ?13|isUnder13|is_under_13|age_too_young|declaredAge|DeclaredAge|AgeBand|underAge|AskParent/i;
    const hits = files.flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .filter((line) => pattern.test(line.replace(/SeasonPageBand|tagForUnderAgeOfConsent/g, '')))
        .map((line) => `${relative(ROOT, path)}: ${line.trim()}`),
    );
    expect(hits.map((hit) => hit.split(':')[0]).sort()).toEqual(['src/api/auth.ts', 'src/api/mock/mockUserPayload.ts', 'src/api/mock/mockUserPayload.ts']);
    expect(hits).toContain('src/api/mock/mockUserPayload.ts: is_under_13: false,');
  });
});
