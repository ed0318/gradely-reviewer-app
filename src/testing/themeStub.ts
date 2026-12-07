/**
 * Test-only: `@/theme/theme` and `@/theme/press` for Node. Colours and fonts read as strings,
 * sizes as 8. Use with `vi.mock('@/theme/theme', () => import('@/testing/themeStub'))`.
 */
const reads = <T>(value: T) => new Proxy({}, { get: () => value }) as Record<string, T>;

export const color = reads('x');
export const font = reads('x');
export const radius = reads(8);
export const space = reads(8);
export const IOS = false;
export const IOS_DIM = {};
export const PRESS_CLIP = {};
export const RIPPLE = {};
export const RIPPLE_ON_PRIMARY = {};
