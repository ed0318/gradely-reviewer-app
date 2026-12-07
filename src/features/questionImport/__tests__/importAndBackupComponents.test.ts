import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportedQuestion, ImportIssue, ParsedQuestions } from '../questionSheet';
import type { BackupFile } from '@/features/backup/backupFiles';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));
vi.mock('@/features/backup/cloudPlatform', () => ({ IS_IPHONE: false, CLOUD_NAME: 'Google Drive', SHOWS_CLOUD_CARD: true }));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { ExportQuestionsRow } = await import('../components/ExportQuestionsRow');
const { ImportPreview } = await import('../components/ImportPreview');
const { ImportIssueList } = await import('../components/ImportIssueList');
const { ChooseFileCard } = await import('../components/ChooseFileCard');
const { BackupActionsRow } = await import('@/features/backup/components/BackupActionsRow');
const { AutoBackupCard } = await import('@/features/backup/components/AutoBackupCard');
const { DeviceBackupRow } = await import('@/features/backup/components/DeviceBackupRow');
const { DeviceBackupList } = await import('@/features/backup/components/DeviceBackupList');
const { BackupHeader } = await import('@/features/backup/components/BackupHeader');

type Node = { props: Record<string, unknown> };
const QUESTION: ImportedQuestion = { type: 'identification', prompt: 'Q', points: 1, choices: [], answer: 'A', lines: 3 };
const parsed = (count: number, issues: ImportIssue[] = []): ParsedQuestions => ({ questions: Array.from({ length: count }, () => QUESTION), issues, directions: {} });
const issues = (count: number): ImportIssue[] => Array.from({ length: count }, (_, index) => ({ row: index + 2, message: 'The type is missing.' }));

beforeEach(() => vi.clearAllMocks());

describe('ExportQuestionsRow (X1, X10, X11)', () => {
  it('reads as a button with its hint, and exports on tap', () => {
    const onPress = vi.fn();
    const row = callComponent(ExportQuestionsRow, { isBusy: false, onPress }) as Node;
    expect(row.props).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'Export questions to Excel', accessibilityHint: "Share this topic's questions and answers as a spreadsheet." });
    (row.props.onPress as () => void)();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('while busy: no tap handler, "Making the file", a spinner in place of the chevron', () => {
    const row = callComponent(ExportQuestionsRow, { isBusy: true, onPress: vi.fn() }) as Node;
    expect(row.props.onPress).toBeUndefined();
    expect(row.props.accessibilityLabel).toBe('Making the file');
    expect(row.props.accessibilityState).toEqual({ busy: true });
    expect(allNamed(row, 'ActivityIndicator')).toHaveLength(1);
  });
});

describe('ChooseFileCard', () => {
  it('says "Reading the file" and is busy while the file is read', () => {
    const card = callComponent(ChooseFileCard, { isBusy: true, isDisabled: true, onPress: vi.fn() }) as Node;
    expect(card.props).toMatchObject({ accessibilityLabel: 'Reading the file', disabled: true, accessibilityState: { busy: true, disabled: true } });
    expect(textsIn(card)).toContain('Reading the file…');
  });
});

describe('ImportIssueList (AC6, AC7)', () => {
  it('lists 8 rows by Excel row number, then "and 4 more.", and says the rest still import', () => {
    const tree = callComponent(ImportIssueList, { issues: issues(12), hasQuestions: true });
    const texts = textsIn(tree);
    expect(texts[0]).toBe('12 rows need a fix');
    expect(texts.filter((text) => text.startsWith('Row '))).toHaveLength(8);
    expect(texts[1]).toBe('Row 2: The type is missing.');
    expect(texts).toContain('and 4 more.');
    expect(texts).toContain('Those rows are skipped. The rest still import.');
  });

  it('shows a whole-file problem with no row number and no "rest still import" (AC8)', () => {
    const texts = textsIn(callComponent(ImportIssueList, { issues: [{ row: 0, message: 'The sheet has no type column.' }], hasQuestions: false }));
    expect(texts).toEqual(['1 row needs a fix', 'The sheet has no type column.']);
  });

  it('draws nothing when there are no issues', () => {
    expect(callComponent(ImportIssueList, { issues: [], hasQuestions: true })).toBeNull();
  });
});

describe('ImportPreview', () => {
  const button = (tree: unknown) => allNamed(tree, 'Pressable')[0];

  it('"5 questions ready" with the type counts and "Import 5 questions" (AC2)', () => {
    const onImport = vi.fn();
    const tree = callComponent(ImportPreview, { parsed: parsed(5), source: 'gradely-template.xlsx', landingCount: 5, isSaving: false, onImport });
    expect(textsIn(tree)).toEqual(expect.arrayContaining(['5 questions ready', '5 identification', 'Import 5 questions']));
    (button(tree).props.onPress as () => void)();
    expect(onImport).toHaveBeenCalled();
  });

  it('"Nothing to import", disabled, when no row is usable (AC8)', () => {
    const tree = callComponent(ImportPreview, { parsed: parsed(0, [{ row: 0, message: 'Empty.' }]), source: 'photo.xlsx', landingCount: 0, isSaving: false, onImport: vi.fn() });
    expect(button(tree).props).toMatchObject({ disabled: true, accessibilityLabel: 'Nothing to import', accessibilityState: { disabled: true, busy: false } });
  });

  it('shows the cap note over 500 and imports 500 (AC10)', () => {
    const tree = callComponent(ImportPreview, { parsed: parsed(742), source: 'big-742.xlsx', landingCount: 500, isSaving: false, onImport: vi.fn() });
    expect(allNamed(tree, 'InfoNote')[0].props.text).toContain('This file has 742 questions. One import adds up to 500');
    expect(button(tree).props.accessibilityLabel).toBe('Import 500 questions');
  });

  it('is disabled and busy while saving (AC15)', () => {
    const tree = callComponent(ImportPreview, { parsed: parsed(5), source: 'x.xlsx', landingCount: 5, isSaving: true, onImport: vi.fn() });
    expect(button(tree).props).toMatchObject({ disabled: true, accessibilityState: { disabled: true, busy: true } });
  });
});

describe('BackupActionsRow (AC4, AC5, AC8)', () => {
  const base = { isBackingUp: false, isCancelling: false, isUploading: false, isFinishing: false, percent: null as number | null, isOtherBusy: false, isPicking: false, onBackUp: vi.fn(), onCancel: vi.fn(), onRestoreFile: vi.fn() };
  const parts = (props: Partial<typeof base>) => {
    const tree = callComponent(BackupActionsRow, { ...base, ...props });
    const [backUp, restoreFile] = allNamed(tree, 'Pressable');
    return { tree, backUp, restoreFile };
  };

  it('idle: Back up now and Restore file both on', () => {
    const { tree, backUp, restoreFile } = parts({});
    expect(textsIn(tree)).toEqual(['Back up now', 'Restore file']);
    expect(backUp.props.disabled).toBe(false);
    expect(restoreFile.props.disabled).toBe(false);
  });

  it('running: becomes "Cancel (42%)", spoken with its progress, and Restore file is off', () => {
    const onCancel = vi.fn();
    const { tree, backUp, restoreFile } = parts({ isBackingUp: true, percent: 42, onCancel });
    expect(textsIn(tree)).toContain('Cancel (42%)');
    expect(backUp.props).toMatchObject({ accessibilityLabel: 'Cancel the backup', accessibilityValue: { text: '42 percent' } });
    (backUp.props.onPress as () => void)();
    expect(onCancel).toHaveBeenCalled();
    expect(restoreFile.props.disabled).toBe(true);
  });

  it('written and finishing: "Finishing…", Cancel is off', () => {
    const { tree, backUp } = parts({ isBackingUp: true, isFinishing: true });
    expect(textsIn(tree)).toContain('Finishing…');
    expect(backUp.props.disabled).toBe(true);
  });

  it('uploading or cancelling: Cancel is off', () => {
    expect(parts({ isBackingUp: true, isUploading: true }).backUp.props.disabled).toBe(true);
    expect(textsIn(parts({ isBackingUp: true, isUploading: true }).tree)).toContain('Uploading…');
    expect(parts({ isBackingUp: true, isCancelling: true }).backUp.props.disabled).toBe(true);
  });

  it('something else running: both off', () => {
    const { backUp, restoreFile } = parts({ isOtherBusy: true });
    expect(backUp.props.disabled).toBe(true);
    expect(restoreFile.props.disabled).toBe(true);
  });
});

describe('AutoBackupCard (AC29)', () => {
  it('is a switch named "Automatic backup" that carries its state', () => {
    const onToggle = vi.fn();
    const tree = callComponent(AutoBackupCard, { setting: { isEnabled: false, frequency: 'weekly', lastRunAt: null }, onToggle, onChooseFrequency: vi.fn() });
    const toggle = allNamed(tree, 'Pressable').find((element) => element.props.accessibilityRole === 'switch');
    expect(toggle?.props).toMatchObject({ accessibilityLabel: 'Automatic backup', accessibilityState: { checked: false } });
    (toggle?.props.onPress as () => void)();
    expect(onToggle).toHaveBeenCalled();
  });
});

describe('device backups', () => {
  const MINE: BackupFile = { name: 'reviewer-2026-12-07.grb', uri: 'file:///b/mine.grb', size: 2048, createdAt: '2026-12-07T10:05:09.000Z', isMine: true };
  const BENS: BackupFile = { ...MINE, name: 'reviewer-ben.grb', uri: 'file:///b/ben.grb', isMine: false };
  const handlers = { onRestore: vi.fn(), onShare: vi.fn(), onDelete: vi.fn() };
  const buttons = (file: BackupFile, isBusy = false) => allNamed(callComponent(DeviceBackupRow, { file, isBusy, ...handlers }), 'FileButton');

  it('your own file says "Locked to your account" and can be restored (AC4)', () => {
    const tree = callComponent(DeviceBackupRow, { file: MINE, isBusy: false, ...handlers });
    expect(textsIn(tree).join(' ')).toContain('Locked to your account');
    const restore = buttons(MINE)[0];
    expect(restore.props).toMatchObject({ accessibilityLabel: `Restore ${MINE.name}`, isDisabled: false });
    (restore.props.onPress as () => void)();
    expect(handlers.onRestore).toHaveBeenCalledWith(MINE);
  });

  it("another account's file says so, and Restore is off with a hint (AC14)", () => {
    const restore = buttons(BENS)[0];
    expect(restore.props).toMatchObject({ isDisabled: true, isOff: true, accessibilityHint: 'This backup belongs to another account.' });
  });

  it('Restore and Share are off while something runs; Delete is labelled with the file name', () => {
    const [restore, share] = buttons(MINE, true);
    expect(restore.props.isDisabled).toBe(true);
    expect(share.props.isDisabled).toBe(true);
    const remove = allNamed(callComponent(DeviceBackupRow, { file: MINE, isBusy: false, ...handlers }), 'Pressable')[0];
    expect(remove.props.accessibilityLabel).toBe(`Delete ${MINE.name}`);
  });

  it('an empty list says where backups went', () => {
    expect(textsIn(callComponent(DeviceBackupList, { files: [], isCloudOn: false, isBusy: false, ...handlers }))).toEqual(['No backups on this device yet.']);
    expect(textsIn(callComponent(DeviceBackupList, { files: [], isCloudOn: true, isBusy: false, ...handlers }))[0]).toBe('No backups waiting on this phone. Online, they go straight to Google Drive.');
  });

  it('the header says NO BACKUP YET, then LAST BACKUP <date> (AC3)', () => {
    expect(textsIn(callComponent(BackupHeader, { lastBackupDate: null }))[0]).toBe('NO BACKUP YET');
    expect(textsIn(callComponent(BackupHeader, { lastBackupDate: new Date('2026-12-07T10:05:09Z') }))[0]).toMatch(/^LAST BACKUP DEC 7$/);
  });
});
