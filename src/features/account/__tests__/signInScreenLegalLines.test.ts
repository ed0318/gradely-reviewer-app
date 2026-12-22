import { beforeEach, describe, expect, it, vi } from 'vitest';

/** reviewer-adults-only AC2, AC3: where the 18+ line sits on each tab, and that no age dialog is left on the screen. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));

const held = vi.hoisted(() => ({ isSignup: true }));
vi.mock('@/features/account/hooks/useAuthForm', () => ({
  useAuthForm: () => ({
    mode: held.isSignup ? 'signup' : 'login',
    isSignup: held.isSignup,
    fields: { email: '', password: '', confirmation: '' },
    passwordRules: [],
    error: null,
    busyMethod: null,
    canSubmit: true,
    isAppleAvailable: false,
    isGoogleAvailable: true,
    isAppleWebFinishing: false,
    switchMode: vi.fn(),
    setEmail: vi.fn(),
    setPassword: vi.fn(),
    setConfirmation: vi.fn(),
    submit: vi.fn(),
    signInWithApple: vi.fn(),
    signInWithAppleOnWeb: vi.fn(),
    signInWithGoogle: vi.fn(),
    logInWithExistingEmail: vi.fn(),
  }),
}));

const stubOf = (...names: string[]) => Object.fromEntries(names.map((name) => [name, Object.assign(() => null, { displayName: name })]));
vi.mock('@/components/AuthScreen', () => stubOf('AuthScreen'));
vi.mock('@/components/Button', () => stubOf('Button'));
vi.mock('@/components/FormMessage', () => stubOf('FormMessage'));
vi.mock('@/features/account/components/AuthBrandHeader', () => stubOf('AuthBrandHeader'));
vi.mock('@/features/account/components/AuthField', () => stubOf('AuthField'));
vi.mock('@/features/account/components/AuthModeTabs', () => stubOf('AuthModeTabs'));
vi.mock('@/features/account/components/LegalNote', () => stubOf('LegalNote'));
vi.mock('@/features/account/components/PasswordRuleList', () => stubOf('PasswordRuleList'));
vi.mock('@/features/account/components/ProviderButtons', () => stubOf('ProviderButtons'));
vi.mock('@/features/account/components/SignUpAgeNote', () => stubOf('SignUpAgeNote'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { collectElements, nameOf } = await import('@/testing/elementTree');
const { default: SignInScreen } = await import('../../../../app/(auth)/sign-in');

const screenOrder = () => {
  const screen = renderHook(() => SignInScreen());
  const names = collectElements(screen.result).map(nameOf);
  cleanupHooks();
  return names.filter((name) => ['Button', 'SignUpAgeNote', 'ProviderButtons', 'LegalNote', 'DeclareAgeDialog'].includes(name));
};

beforeEach(() => vi.clearAllMocks());

describe('the sign-in screen', () => {
  it('Create account: the 18+ line sits directly under the button, before the provider buttons, and the bottom note is not shown twice (AC2)', () => {
    held.isSignup = true;
    expect(screenOrder()).toEqual(['Button', 'SignUpAgeNote', 'ProviderButtons']);
  });

  it('Log in: the bottom note carries the 18+ confirmation and the sign-up line is not shown (AC3)', () => {
    held.isSignup = false;
    expect(screenOrder()).toEqual(['Button', 'ProviderButtons', 'LegalNote']);
  });
});
