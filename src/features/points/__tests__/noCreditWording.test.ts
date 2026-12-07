import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * AC1: no screen, sheet, notification, accessibility label or error message
 * says "credit". Reads every app source file, drops comments and console
 * logging, and looks for the word "credit" or "credits" inside string literals
 * and JSX text. Identifiers and wire keys such as `credited_units` are not
 * words the user sees and do not match.
 */

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const SOURCE_FOLDERS = ['app', 'src'];
const CREDIT_WORD = /\bcredits?\b/i;

function listSourceFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return name === '__tests__' || name === 'testing' ? [] : listSourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function stripCommentsAndLogs(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
    .replace(/console\.(warn|error|log|info)\([^;]*\);?/g, '');
}

/** String literals ('…', "…", `…`) and JSX text (>…<). */
function findUserText(source: string): string[] {
  const literals = source.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? [];
  const jsxText = source.match(/>[^<>{}]+</g) ?? [];
  return [...literals, ...jsxText];
}

describe('AC1: the app never says "credit"', () => {
  it('has no "credit" in any string or JSX text in app/ or src/', () => {
    const offenders = SOURCE_FOLDERS.flatMap((folder) => listSourceFiles(join(ROOT, folder))).flatMap((file) =>
      findUserText(stripCommentsAndLogs(readFileSync(file, 'utf8')))
        .filter((text) => CREDIT_WORD.test(text))
        .map((text) => `${relative(ROOT, file)}: ${text.trim().slice(0, 80)}`),
    );
    expect(offenders).toEqual([]);
  });

  it('would catch one (the check itself works)', () => {
    const sample = `// a credit comment is fine\nconst label = 'Buy credits';\nconsole.warn('credit log is fine');\n<Text>1 credit</Text>`;
    expect(findUserText(stripCommentsAndLogs(sample)).filter((text) => CREDIT_WORD.test(text))).toEqual(["'Buy credits'", '>1 credit<']);
  });
});
