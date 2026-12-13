import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-clipboard', () => ({ getStringAsync: vi.fn(), setStringAsync: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const Clipboard = await import('expo-clipboard');
const { useClipboardRecipientId } = await import('../useClipboardRecipientId');
const { PASTE_EMPTY_NOTE } = await import('../sendWords');

const read = vi.mocked(Clipboard.getStringAsync);

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('Paste for the User ID box (D14)', () => {
  it('hands the clipboard text over untouched; trimming and checking happen in the form', async () => {
    read.mockResolvedValueOnce(' aB3xK9q\n');
    const onText = vi.fn();
    const hook = renderHook(() => useClipboardRecipientId(onText));
    hook.result.paste();
    await settle();
    expect(onText).toHaveBeenCalledWith(' aB3xK9q\n');
    expect(hook.result.isEmptyNoteShown).toBe(false);
  });

  it('an empty clipboard gives the note and fills nothing; the next edit clears it', async () => {
    read.mockResolvedValueOnce('  \n');
    const onText = vi.fn();
    const hook = renderHook(() => useClipboardRecipientId(onText));
    hook.result.paste();
    await settle();
    expect(onText).not.toHaveBeenCalled();
    expect(hook.result.isEmptyNoteShown).toBe(true);
    expect(PASTE_EMPTY_NOTE).toBe('Nothing to paste yet. Copy their User ID first.');
    hook.result.clearEmptyNote();
    expect(hook.result.isEmptyNoteShown).toBe(false);
  });

  it('a clipboard that cannot be read is treated as empty', async () => {
    read.mockRejectedValueOnce(new Error('denied'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const hook = renderHook(() => useClipboardRecipientId(vi.fn()));
    hook.result.paste();
    await settle();
    expect(hook.result.isEmptyNoteShown).toBe(true);
    warn.mockRestore();
  });

  it('a late answer after the screen is gone does nothing', async () => {
    let release: (text: string) => void = () => undefined;
    read.mockImplementationOnce(() => new Promise<string>((resolve) => (release = resolve)));
    const onText = vi.fn();
    const hook = renderHook(() => useClipboardRecipientId(onText));
    hook.result.paste();
    hook.unmount();
    release('aB3xK9q');
    await settle();
    expect(onText).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
