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
vi.mock('@/components/AnchoredMenu', () => ({ AnchoredMenu: Object.assign(() => null, { displayName: 'AnchoredMenu' }) }));
vi.mock('@/components/BackBar', () => ({ BarAction: Object.assign(() => null, { displayName: 'BarAction' }) }));
vi.mock('@/features/topics/components/MenuRow', () => ({ MenuRow: Object.assign(() => null, { displayName: 'MenuRow' }) }));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/features/backup/cloudPlatform', () => ({ IS_IPHONE: false, CLOUD_NAME: 'Google Drive', SHOWS_CLOUD_CARD: true }));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { TopicMenu } = await import('@/features/topics/components/TopicMenu');
const { TopicMenuButton } = await import('@/features/topics/components/TopicMenuButton');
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

describe('the topic menu rows (X1, X10, X11)', () => {
  const handlers = () => ({ onClose: vi.fn(), onRename: vi.fn(), onImport: vi.fn(), onExport: vi.fn(), onDelete: vi.fn() });
  const draw = (canExport: boolean, given = handlers()) => ({ given, tree: callComponent(TopicMenu, { anchor: { x: 0, y: 0, width: 40, height: 40 }, topicTitle: 'Photosynthesis', canExport, ...given }) });
  const rows = (tree: unknown) => allNamed(tree, 'MenuRow');

  it('lists Rename, Import, Export, Delete under the topic name, each a menu item with its icon', () => {
    const { tree } = draw(true);
    expect(allNamed(tree, 'AnchoredMenu')[0].props.title).toBe('PHOTOSYNTHESIS');
    expect(rows(tree).map((row) => [row.props.label, row.props.icon, row.props.role])).toEqual([
      ['Rename topic', 'edit', 'menuitem'],
      ['Import questions from Excel', 'uploadFile', 'menuitem'],
      ['Export questions to Excel', 'download', 'menuitem'],
      ['Delete topic', 'delete', 'menuitem'],
    ]);
    expect(allNamed(tree, 'Divider')).toHaveLength(3);
  });

  it('hints Import and Export with the old rows\' subtitles', () => {
    const [, importRow, exportRow] = rows(draw(true).tree);
    expect(importRow.props.hint).toBe('Fill in a spreadsheet once instead of typing each question.');
    expect(exportRow.props.hint).toBe("Share this topic's questions and answers as a spreadsheet.");
  });

  it('Import closes the menu, then opens the import route through onImport', () => {
    const { tree, given } = draw(true);
    (rows(tree)[1].props.onPress as () => void)();
    expect(given.onClose).toHaveBeenCalledTimes(1);
    expect(given.onImport).toHaveBeenCalledTimes(1);
    expect(given.onClose.mock.invocationCallOrder[0]).toBeLessThan(given.onImport.mock.invocationCallOrder[0]);
  });

  it('Rename and Delete are there for every topic, whatever its questions came from', () => {
    const labels = rows(draw(true).tree).map((row) => row.props.label);
    expect(labels).toContain('Rename topic');
    expect(labels).toContain('Delete topic');
  });

  it('Export closes the menu, then exports', () => {
    const { tree, given } = draw(true);
    (rows(tree)[2].props.onPress as () => void)();
    expect(given.onClose).toHaveBeenCalledTimes(1);
    expect(given.onExport).toHaveBeenCalledTimes(1);
  });

  it('has no Export row, and no stray divider, in a topic with no questions (D4)', () => {
    const { tree } = draw(false);
    expect(rows(tree).map((row) => row.props.label)).toEqual(['Rename topic', 'Import questions from Excel', 'Delete topic']);
    expect(allNamed(tree, 'Divider')).toHaveLength(2);
  });
});

describe('TopicMenuButton (X10, X11)', () => {
  const anchorRef = { current: null };

  it('is the ⋮ "Topic options" at rest', () => {
    const onPress = vi.fn();
    const tree = callComponent(TopicMenuButton, { anchorRef, isExporting: false, onPress });
    const action = allNamed(tree, 'BarAction')[0];
    expect(action.props).toMatchObject({ icon: 'moreVertical', accessibilityLabel: 'Topic options' });
    (action.props.onPress as () => void)();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('while the file is made: a busy spinner called "Making the file" replaces the ⋮, and nothing can be tapped', () => {
    const onPress = vi.fn();
    const tree = callComponent(TopicMenuButton, { anchorRef, isExporting: true, onPress });
    expect(allNamed(tree, 'BarAction')).toHaveLength(0);
    expect(allNamed(tree, 'ActivityIndicator')).toHaveLength(1);
    const spinner = allNamed(tree, 'View').find((view) => view.props.accessibilityLabel === 'Making the file');
    expect(spinner?.props).toMatchObject({ accessible: true, accessibilityState: { busy: true } });
    expect(spinner?.props.onPress).toBeUndefined();
    expect(allNamed(tree, 'Pressable')).toHaveLength(0);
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

  it('says how many fit when the topic has less room than the file has new questions (AC27)', () => {
    const tree = callComponent(ImportPreview, { parsed: parsed(742), source: 'big-742.xlsx', landingCount: 40, newCount: 742, roomLeft: 40, isSaving: false, onImport: vi.fn() });
    expect(allNamed(tree, 'InfoNote')[0].props.text).toBe('This topic has room for 40 more questions, so the first 40 will be added. Make another topic for the rest.');
    expect(button(tree).props.accessibilityLabel).toBe('Import 40 questions');
  });

  it('says the topic is full and turns Import off', () => {
    const tree = callComponent(ImportPreview, { parsed: parsed(742), source: 'big-742.xlsx', landingCount: 0, newCount: 642, skippedCount: 100, roomLeft: 0, isSaving: false, onImport: vi.fn() });
    expect(allNamed(tree, 'InfoNote')[0].props.text).toBe('This topic is full. It holds up to 100 questions.');
    expect(button(tree).props).toMatchObject({ disabled: true, accessibilityLabel: 'Nothing to import' });
  });

  it('shows no room note when the new questions all fit, or when the topic could not be read', () => {
    const fits = callComponent(ImportPreview, { parsed: parsed(30), source: 'a.xlsx', landingCount: 30, newCount: 30, roomLeft: 40, isSaving: false, onImport: vi.fn() });
    expect(allNamed(fits, 'InfoNote')).toHaveLength(0);
    const unknown = callComponent(ImportPreview, { parsed: parsed(30), source: 'a.xlsx', landingCount: 30, newCount: 30, roomLeft: null, isSaving: false, onImport: vi.fn() });
    expect(allNamed(unknown, 'InfoNote')).toHaveLength(0);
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
    const eyebrowOf = (lastBackupDate: Date | null) => (callComponent(BackupHeader, { lastBackupDate }) as Node).props.eyebrow;
    expect(eyebrowOf(null)).toBe('NO BACKUP YET');
    expect(eyebrowOf(new Date('2026-12-07T10:05:09Z'))).toMatch(/^LAST BACKUP DEC 7$/);
    expect((callComponent(BackupHeader, { lastBackupDate: null }) as Node).props.backLabel).toBe('Settings');
  });
});
