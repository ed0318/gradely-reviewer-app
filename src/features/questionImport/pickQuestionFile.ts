import type * as DocumentPickerModule from 'expo-document-picker';
import { MAX_IMPORT_BYTES } from './importLimits';
import { IMPORT_NOTICE } from './importMessages';
import { parseQuestionFile, type ParsedQuestions } from './questionSheet';
import { isTruncatedZip } from './truncatedZip';

/** The two things the phone provides: the picker, and a file's bytes. Swapped for fakes in tests. */
export type FilePickerPorts = {
  /** Rejects when this build has no picker, which is every dev client made before it was added. */
  loadPicker: () => Promise<Pick<typeof DocumentPickerModule, 'getDocumentAsync'>>;
  readBytes: (uri: string) => Promise<Uint8Array>;
};

export type PickOutcome =
  | { kind: 'cancelled' }
  | { kind: 'notice'; message: string }
  | { kind: 'read'; name: string; parsed: ParsedQuestions };

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Spreadsheet apps and cloud drives disagree about what to call a CSV, so all the names it goes by are accepted. */
const SPREADSHEET_TYPES = [XLSX_MIME, 'application/vnd.ms-excel', 'text/csv', 'text/comma-separated-values', 'text/plain', 'application/csv'];

/** Asks for a file, reads it and parses it. Never throws: a failure comes back as the notice to show. */
export async function pickQuestionFile(ports: FilePickerPorts): Promise<PickOutcome> {
  let picker: Awaited<ReturnType<FilePickerPorts['loadPicker']>>;
  try {
    picker = await ports.loadPicker();
  } catch {
    return { kind: 'notice', message: IMPORT_NOTICE.pickerMissing };
  }
  try {
    const picked = await picker.getDocumentAsync({ type: SPREADSHEET_TYPES, copyToCacheDirectory: true });
    const asset = picked.canceled ? undefined : picked.assets?.[0];
    if (!asset) return { kind: 'cancelled' };
    if ((asset.size ?? 0) > MAX_IMPORT_BYTES) return { kind: 'notice', message: IMPORT_NOTICE.tooLarge };
    const bytes = await ports.readBytes(asset.uri);
    // A provider may report no size, so the bytes themselves are checked too.
    if (bytes.length > MAX_IMPORT_BYTES) return { kind: 'notice', message: IMPORT_NOTICE.tooLarge };
    if (isTruncatedZip(bytes)) return { kind: 'notice', message: IMPORT_NOTICE.unreadable };
    return { kind: 'read', name: asset.name, parsed: parseQuestionFile(bytes) };
  } catch {
    return { kind: 'notice', message: IMPORT_NOTICE.unreadable };
  }
}
