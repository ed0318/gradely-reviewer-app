/** "PK\x03\x04": the first bytes of a zip, which an .xlsx is. */
const LOCAL_HEADER = [0x50, 0x4b, 0x03, 0x04];
/** The end-of-central-directory record: "PK\x05\x06", then 18 more bytes, then a comment of up to 65,535. */
const END_RECORD = [0x50, 0x4b, 0x05, 0x06];
const END_RECORD_LENGTH = 22;
const MAX_COMMENT_LENGTH = 0xffff;

const startsWith = (bytes: Uint8Array, signature: readonly number[], at: number): boolean => signature.every((byte, offset) => bytes[at + offset] === byte);

/**
 * Whether these bytes begin like a zip but never reach its end record: a download that stopped early, or a
 * cloud file that was only partly fetched. The check rejects a cut-off zip before it is parsed.
 * A CSV, an .xls and a whole workbook are not truncated.
 */
export function isTruncatedZip(bytes: Uint8Array): boolean {
  if (bytes.length < LOCAL_HEADER.length || !startsWith(bytes, LOCAL_HEADER, 0)) return false;
  const lastStart = bytes.length - END_RECORD_LENGTH;
  const firstStart = Math.max(0, lastStart - MAX_COMMENT_LENGTH);
  for (let at = lastStart; at >= firstStart; at -= 1) {
    if (!startsWith(bytes, END_RECORD, at)) continue;
    // The record says how long its comment is; a real one ends exactly where the file does.
    const commentLength = bytes[at + 20] | (bytes[at + 21] << 8);
    if (at + END_RECORD_LENGTH + commentLength <= bytes.length) return false;
  }
  return true;
}
