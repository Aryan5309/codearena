import { lazy, Suspense, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/useAuth';

const AuthScene3D = lazy(() => import('../components/AuthScene3D'));

export default function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register } = useAuth();

  const mode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const redirectTarget = location.state?.from || '/home';

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const switchMode = (nextMode) => {
    setErrorMessage('');
    setStatusMessage('');
    setSearchParams(nextMode === 'signup' ? { mode: 'signup' } : {});
  };

  const handleForgotPassword = () => {
    setErrorMessage('');
    setStatusMessage(
      'Self-service password reset is currently unavailable (email verification/reset token delivery is not enabled yet).',
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setLoading(true);

    try {
      if (mode === 'signin') {
        await login({ email, password, rememberMe });
      } else {
        await register({
          fullName,
          username,
          email,
          password,
          confirmPassword,
        });
      }
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      setErrorMessage(error.message || 'Authentication request failed.');
    } finally {
      setLoading(false);
    }
  };

  const isSignUp = mode === 'signup';

  return (
    <div className="mx-auto max-w-5xl py-2 sm:py-6">
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#E6E0D6] bg-white lg:grid-cols-12">
        {/* Left: Form Panel */}
        <div className="p-6 sm:p-10 lg:col-span-6">
          {/* Eyebrow */}
          <div className="inline-flex items-center rounded bg-[#F5F0E6] px-2.5 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B5E50]">
            {isSignUp ? 'Join the Arena' : 'Welcome Back to the Arena'}
          </div>

          <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
            {isSignUp ? 'Create your account' : 'Sign in to CodeArena'}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
            {isSignUp
              ? 'Register with your college email to track practice across subjects.'
              : 'Enter your college credentials or student email to resume your coding journey.'}
          </p>

          {/* Smooth Mode Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-6 grid grid-cols-2 rounded-lg border border-[#E6E0D6] bg-[#FAF7F2] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isSignUp}
              onClick={() => switchMode('signin')}
              className={[
                'min-h-[40px] rounded-md text-xs font-semibold transition-colors',
                !isSignUp
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#52525B] hover:text-[#18181B]',
              ].join(' ')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignUp}
              onClick={() => switchMode('signup')}
              className={[
                'min-h-[40px] rounded-md text-xs font-semibold transition-colors',
                isSignUp
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#52525B] hover:text-[#18181B]',
              ].join(' ')}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {isSignUp && (
              <>
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold text-[#18181B]"
                  >
                    Student Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Rohan Sharma"
                    required
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-white px-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-xs font-semibold text-[#18181B]"
                  >
                    Username
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="rohan_cs25"
                    required
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-white px-3.5 font-mono text-sm text-[#18181B] placeholder:font-sans placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#71717A]">
                    3–50 characters: letters, numbers, underscores, dots, or hyphens.
                  </p>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-[#18181B]"
              >
                {isSignUp ? 'College / Email' : 'Email Address'}
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@college.edu"
                required
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-white px-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[#18181B]"
                >
                  Password
                </label>
                {!isSignUp && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-medium text-[#18181B] underline underline-offset-4 hover:text-[#D95D24]"
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-white pr-11 pl-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] items-center justify-center text-[#71717A] hover:text-[#18181B]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {isSignUp && (
                <p className="mt-1 text-[11px] text-[#71717A]">
                  Must be 8–72 characters.
                </p>
              )}
            </div>

            {isSignUp && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-semibold text-[#18181B]"
                >
                  Confirm Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="min-h-[44px] w-full rounded-lg border border-[#E6E0D6] bg-white pr-11 pl-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] items-center justify-center text-[#71717A] hover:text-[#18181B]"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {!isSignUp && (
              <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-xs text-[#52525B]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D9D5CB] accent-[#D95D24]"
                />
                <span>Remember me for 30 days</span>
              </label>
            )}

            {errorMessage && (
              <p
                role="alert"
                className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                {errorMessage}
              </p>
            )}

            {statusMessage && (
              <div
                role="status"
                className="space-y-1.5 rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#18181B]"
              >
                <p>{statusMessage}</p>
                <p className="text-[11px] text-[#52525B]">
                  Need help? Visit{' '}
                  <Link to="/contact" className="font-semibold text-[#D95D24] underline">
                    Contact Support
                  </Link>{' '}
                  or create a new account.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[44px] w-full items-center justify-between rounded-lg bg-[#D95D24] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-65"
            >
              <span>{isSignUp ? 'Create Account' : 'Sign In'}</span>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#52525B]">
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={() => switchMode(isSignUp ? 'signin' : 'signup')}
              className="font-semibold text-[#18181B] underline underline-offset-4 hover:text-[#D95D24]"
            >
              {isSignUp ? 'Sign in' : 'Sign up for free'}
            </button>
          </p>
        </div>

        {/* Right: Warm Terracotta & Ivory 3D Visual Panel */}
        <div className="flex flex-col justify-between border-t border-[#E6E0D6] bg-[#F4EFE6] p-6 sm:p-8 lg:col-span-6 lg:border-t-0 lg:border-l">
          <div className="h-[230px] w-full sm:h-[290px] lg:h-[380px]">
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center font-mono text-xs text-[#6B5E50]">
                  Loading 3D Preview...
                </div>
              }
            >
              <AuthScene3D />
            </Suspense>
          </div>

          <div className="pt-4 text-center">
            <h2 className="text-base font-bold tracking-tight text-[#18181B]">
              Learn. Code. Compete.
            </h2>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[#52525B]">
              Master Java, Python, DSA, and Web Tech on a platform built for students.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
