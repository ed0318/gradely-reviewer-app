import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The tour only points (D16): nothing in it moves the screen, except Settings → Take the tour going Home. */
function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const root = join(__dirname, '..');
const files = sourceFiles(root);

describe('the tour never calls the router', () => {
  it('imports no router, and calls no navigate, push, replace or dismissTo, outside useTakeTheTour', () => {
    expect(files.length).toBeGreaterThan(10);
    for (const file of files.filter((path) => !path.endsWith('useTakeTheTour.ts'))) {
      // Hooks from expo-router (usePathname, useIsFocused) only read; the router object is what moves the screen.
      const text = readFileSync(file, 'utf8').replaceAll('expo-router', '');
      expect(text, file).not.toMatch(/\brouter\b|useRouter|router\.(push|navigate|replace|back|dismissTo)/);
    }
  });

  it('has no openStepPlace and no "Open it" button', () => {
    expect(files.some((path) => path.endsWith('openStepPlace.ts'))).toBe(false);
    for (const file of files) expect(readFileSync(file, 'utf8'), file).not.toContain('Open it');
  });
});
