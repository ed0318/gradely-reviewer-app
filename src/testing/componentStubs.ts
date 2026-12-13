/**
 * Test-only: named stand-ins for the shared components, so a feature component can be called as a
 * function and its tree read back. Use with, for example,
 * `vi.mock('@/components/Button', () => import('@/testing/componentStubs'))`: every mocked path gets
 * the whole set, so each finds its own export.
 */
const stand = (name: string) => Object.assign(() => null, { displayName: name });

export const Button = stand('Button');
export const Card = stand('Card');
export const Icon = stand('Icon');
export const InlineActionButton = stand('InlineActionButton');
export const InfoNote = stand('InfoNote');
export const AnnouncedNote = stand('AnnouncedNote');
export const Note = stand('Note');
export const Eyebrow = stand('Eyebrow');
export const Divider = stand('Divider');
export const Collapsible = stand('Collapsible');
export const ShowAllLink = stand('ShowAllLink');
export const HomeSectionEmpty = stand('HomeSectionEmpty');
export const HomeSectionReadError = stand('HomeSectionReadError');
export const Row = stand('Row');
export const Segmented = stand('Segmented');
export const SearchField = stand('SearchField');
export const FormMessage = stand('FormMessage');
export const ProgressBar = stand('ProgressBar');
export const Sheet = stand('Sheet');
export const EmptyState = stand('EmptyState');
export const BackBar = stand('BackBar');
export const PushedScreenHeader = stand('PushedScreenHeader');
export const EmptyStateWithAction = stand('EmptyStateWithAction');
export const SearchSortControls = stand('SearchSortControls');
export const FilterMenuButton = stand('FilterMenuButton');
export const ComboBox = stand('ComboBox');
export const Screen = stand('Screen');
export const SeasonCorner = stand('SeasonCorner');
export const CORNER_KEEPOUT = { right: 0 };
export const SettingsSection = stand('SettingsSection');
export const TourTarget = stand('TourTarget');
