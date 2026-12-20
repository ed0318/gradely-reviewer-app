import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
const stand = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });
vi.mock('@/components/AnchoredMenu', () => stand('AnchoredMenu'));
vi.mock('@/components/Divider', () => stand('Divider'));
vi.mock('../components/MenuRow', () => stand('MenuRow'));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { TopicMenu } = await import('../components/TopicMenu');

const props = { anchor: null, topicTitle: 'Algebra', canExport: true, onClose: vi.fn(), onRename: vi.fn(), onImportTemplates: vi.fn() as (() => void) | undefined, onImport: vi.fn(), onExport: vi.fn(), onDelete: vi.fn() };
const labels = (tree: unknown) => allNamed(tree, 'MenuRow').map((element) => element.props.label);

describe('the topic menu', () => {
  it('lists Import questions from templates above the Excel row', () => {
    expect(labels(callComponent(TopicMenu, props))).toEqual(['Rename topic', 'Import questions from templates', 'Import questions from Excel', 'Export questions to Excel', 'Delete topic']);
  });

  it('closes, then opens the templates, when its row is tapped', () => {
    const order: string[] = [];
    const tree = callComponent(TopicMenu, { ...props, onClose: () => order.push('close'), onImportTemplates: () => order.push('templates') });
    (allNamed(tree, 'MenuRow')[1].props.onPress as () => void)();
    expect(order).toEqual(['close', 'templates']);
  });

  it('leaves the row out for level Other', () => {
    expect(labels(callComponent(TopicMenu, { ...props, onImportTemplates: undefined }))).not.toContain('Import questions from templates');
  });
});
