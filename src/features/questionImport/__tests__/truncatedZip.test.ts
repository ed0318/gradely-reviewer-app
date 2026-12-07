import { describe, expect, it } from 'vitest';
import { buildTemplateWorkbook } from '../questionSheet';
import { isTruncatedZip } from '../truncatedZip';

const bytesOf = (text: string) => new TextEncoder().encode(text);

describe('isTruncatedZip', () => {
  const workbook = buildTemplateWorkbook();

  it('accepts a whole workbook', () => {
    expect(isTruncatedZip(workbook)).toBe(false);
  });

  it('accepts a workbook whose zip carries a comment after the end record', () => {
    const comment = bytesOf('made by hand');
    const commented = new Uint8Array(workbook.length + comment.length);
    commented.set(workbook);
    commented.set(comment, workbook.length);
    // The comment length sits in the last two bytes of the 22-byte record.
    commented[workbook.length - 2] = comment.length;
    commented[workbook.length - 1] = 0;
    expect(isTruncatedZip(commented)).toBe(false);
  });

  it('turns away a workbook cut off before its end record', () => {
    expect(isTruncatedZip(workbook.slice(0, Math.floor(workbook.length / 2)))).toBe(true);
    expect(isTruncatedZip(workbook.slice(0, workbook.length - 1))).toBe(true);
  });

  it('turns away a workbook whose comment was cut short', () => {
    const comment = bytesOf('made by hand');
    const cut = new Uint8Array(workbook.length + 3);
    cut.set(workbook);
    cut.set(comment.slice(0, 3), workbook.length);
    cut[workbook.length - 2] = comment.length;
    cut[workbook.length - 1] = 0;
    expect(isTruncatedZip(cut)).toBe(true);
  });

  it('turns away a zip that is only its first few bytes', () => {
    expect(isTruncatedZip(workbook.slice(0, 4))).toBe(true);
    expect(isTruncatedZip(workbook.slice(0, 10))).toBe(true);
  });

  it('leaves anything that is not a zip to the parser', () => {
    expect(isTruncatedZip(bytesOf('type,question,answer\nidentification,Capital?,Manila'))).toBe(false);
    expect(isTruncatedZip(new Uint8Array(0))).toBe(false);
    expect(isTruncatedZip(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toBe(false);
  });
});
