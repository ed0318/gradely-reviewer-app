import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../../../../..');
const PACKAGE = 'react-native-google-mobile-ads';
const ONLY_FILE = 'src/features/points/ads/adMobAdsGateway.ts';

function listSources(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return name === '__tests__' || name === 'node_modules' ? [] : listSources(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe('the ads SDK boundary', () => {
  it('names the package in exactly one source file', () => {
    const files = [...listSources(join(ROOT, 'src')), ...listSources(join(ROOT, 'app'))].filter((file) => readFileSync(file, 'utf8').includes(PACKAGE));
    expect(files.map((file) => relative(ROOT, file))).toEqual([ONLY_FILE]);
  });

  it('requires it lazily, never as a top-level import', () => {
    const source = readFileSync(join(ROOT, ONLY_FILE), 'utf8');
    expect(source).not.toMatch(/^import .*react-native-google-mobile-ads/m);
    expect(source).toMatch(/require\('react-native-google-mobile-ads'\)/);
  });
});
