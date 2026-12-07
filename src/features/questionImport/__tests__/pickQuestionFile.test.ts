import { describe, expect, it, vi } from 'vitest';
import { MAX_IMPORT_BYTES } from '../importLimits';
import { IMPORT_NOTICE } from '../importMessages';
import { pickQuestionFile, type FilePickerPorts } from '../pickQuestionFile';
import { buildTemplateWorkbook } from '../questionSheet';

type Picked = { canceled: boolean; assets?: Array<{ uri: string; name: string; size?: number }> };

/** Ports that answer with `picked` and `bytes`, and count what they were asked. */
function portsFor(picked: Picked, bytes: Uint8Array | Error = new Uint8Array(0)) {
  const getDocumentAsync = vi.fn(async () => picked);
  const readBytes = vi.fn(async () => {
    if (bytes instanceof Error) throw bytes;
    return bytes;
  });
  const ports = { loadPicker: async () => ({ getDocumentAsync }), readBytes } as unknown as FilePickerPorts;
  return { ports, getDocumentAsync, readBytes };
}

const asset = (overrides: Partial<{ name: string; size: number }> = {}) => ({ canceled: false, assets: [{ uri: 'file:///cache/questions.xlsx', name: 'questions.xlsx', size: 1000, ...overrides }] });

describe('pickQuestionFile', () => {
  it('reads the template it hands out and names the file', async () => {
    const { ports, getDocumentAsync } = portsFor(asset(), buildTemplateWorkbook());
    const outcome = await pickQuestionFile(ports);
    expect(outcome.kind).toBe('read');
    if (outcome.kind !== 'read') return;
    expect(outcome.name).toBe('questions.xlsx');
    expect(outcome.parsed.questions).toHaveLength(5);
    expect(outcome.parsed.issues).toEqual([]);
    expect(getDocumentAsync).toHaveBeenCalledWith(expect.objectContaining({ copyToCacheDirectory: true }));
  });

  it('shows the update notice when this build has no picker', async () => {
    const ports = { loadPicker: async () => Promise.reject(new Error('Cannot find native module')), readBytes: vi.fn() } as unknown as FilePickerPorts;
    expect(await pickQuestionFile(ports)).toEqual({ kind: 'notice', message: IMPORT_NOTICE.pickerMissing });
  });

  it('changes nothing when the picker is cancelled', async () => {
    const { ports, readBytes } = portsFor({ canceled: true });
    expect(await pickQuestionFile(ports)).toEqual({ kind: 'cancelled' });
    expect(readBytes).not.toHaveBeenCalled();
  });

  it('changes nothing when the picker returns no file', async () => {
    expect(await pickQuestionFile(portsFor({ canceled: false, assets: [] }).ports)).toEqual({ kind: 'cancelled' });
  });

  it('turns away a file over 5 MB without reading it', async () => {
    const { ports, readBytes } = portsFor(asset({ size: MAX_IMPORT_BYTES + 1 }));
    expect(await pickQuestionFile(ports)).toEqual({ kind: 'notice', message: IMPORT_NOTICE.tooLarge });
    expect(readBytes).not.toHaveBeenCalled();
  });

  it('turns away a file over 5 MB when the picker reports no size, once it has been read', async () => {
    const { ports, readBytes } = portsFor({ canceled: false, assets: [{ uri: 'file:///cache/questions.xlsx', name: 'questions.xlsx' }] }, new Uint8Array(MAX_IMPORT_BYTES + 1));
    expect(await pickQuestionFile(ports)).toEqual({ kind: 'notice', message: IMPORT_NOTICE.tooLarge });
    expect(readBytes).toHaveBeenCalledOnce();
  });

  it('takes a file of exactly 5 MB', async () => {
    const outcome = await pickQuestionFile(portsFor(asset({ size: MAX_IMPORT_BYTES }), new TextEncoder().encode('type,question,answer')).ports);
    expect(outcome.kind).toBe('read');
  });

  it('says the file could not be opened when it cannot be read (a cloud file not downloaded)', async () => {
    const { ports } = portsFor(asset(), new Error('not downloaded'));
    expect(await pickQuestionFile(ports)).toEqual({ kind: 'notice', message: IMPORT_NOTICE.unreadable });
  });

  it('says the file could not be opened for a workbook cut off before its end, without handing it to SheetJS', async () => {
    const whole = buildTemplateWorkbook();
    const { ports } = portsFor(asset(), whole.slice(0, Math.floor(whole.length * 0.6)));
    expect(await pickQuestionFile(ports)).toEqual({ kind: 'notice', message: IMPORT_NOTICE.unreadable });
  });

  it('reports a file that is not a spreadsheet as a whole-file problem, not a notice', async () => {
    const outcome = await pickQuestionFile(portsFor(asset({ name: 'photo.csv' }), Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])).ports);
    expect(outcome.kind).toBe('read');
    if (outcome.kind === 'read') expect(outcome.parsed.questions).toEqual([]);
  });
});
