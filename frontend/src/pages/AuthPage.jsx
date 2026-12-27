import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import {
  BottomGradient,
  BoxReveal,
  CodeArenaOrbitDisplay,
  GlowInput,
  Ripple,
} from '../components/ui/auth-animations';

export default function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isLoading, login, register } = useAuth();

  // Sync active tab with URL query (?mode=signup -> Create Account, default / ?mode=login -> Sign In)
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
    setSearchParams(nextMode === 'signup' ? { mode: 'signup' } : { mode: 'login' });
  };

  const handleForgotPassword = () => {
    setErrorMessage('');
    setStatusMessage(
      'Self-service password reset is currently unavailable. Please contact support if you need help accessing your account.',
    );
  };

  // Wired directly to Spring Boot JWT auth endpoints (/api/auth/login & /api/auth/register)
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

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center font-mono text-xs tracking-wide text-[#57534E]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#D95D24]" aria-hidden="true" />
        <span>Checking session...</span>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  return (
    <div className="mx-auto max-w-5xl py-6 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#E6E0D6] bg-white lg:grid-cols-12"
      >
        {/* Left Panel: Editorial Ripple & Orbiting Subject Icons (Desktop lg+ only) */}
        <div className="relative hidden min-h-[560px] flex-col items-center justify-center overflow-hidden border-r border-[#E6E0D6] bg-[#F3EFE8] lg:col-span-6 lg:flex">
          <Ripple mainCircleSize={210} mainCircleOpacity={0.48} numCircles={7} />
          <CodeArenaOrbitDisplay text="CodeArena" />
        </div>

        {/* Right Panel: Sign In / Create Account Form Area */}
        <div className="p-6 sm:p-10 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#E6E0D6] bg-[#FDFBF7] px-2.5 py-1 eyebrow-label text-[#D95D24]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D95D24]" aria-hidden="true" />
            <span>{isSignUp ? 'Join the Arena' : 'Welcome Back to the Arena'}</span>
          </div>

          <BoxReveal boxColor="#D95D24" duration={0.5} width="100%">
            <h1 className="mt-4 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-[34px]">
              {isSignUp ? 'Create your account' : 'Sign in to CodeArena'}
            </h1>
          </BoxReveal>

          <BoxReveal boxColor="#D95D24" duration={0.5} delay={0.08} width="100%">
            <p className="mt-2 max-w-prose font-sans text-[15px] font-normal leading-[1.68] text-[#44403C] sm:text-base">
              {isSignUp
                ? 'Register with your college email to track practice across subjects.'
                : 'Enter your college credentials or student email to resume your coding journey.'}
            </p>
          </BoxReveal>

          {/* Animated Mode Switcher using shared Framer Motion layoutId pill */}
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
                'relative min-h-[40px] rounded-md text-xs font-semibold transition-colors',
                !isSignUp ? 'text-[#18181B]' : 'text-[#57534E] hover:text-[#18181B]',
              ].join(' ')}
            >
              {!isSignUp && (
                <motion.span
                  layoutId="authActivePill"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-md border border-[#E6E0D6]/80 bg-white shadow-xs"
                />
              )}
              <span className="relative z-10">Sign In</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={isSignUp}
              onClick={() => switchMode('signup')}
              className={[
                'relative min-h-[40px] rounded-md text-xs font-semibold transition-colors',
                isSignUp ? 'text-[#18181B]' : 'text-[#57534E] hover:text-[#18181B]',
              ].join(' ')}
            >
              {isSignUp && (
                <motion.span
                  layoutId="authActivePill"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-md border border-[#E6E0D6]/80 bg-white shadow-xs"
                />
              )}
              <span className="relative z-10">Create Account</span>
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.form
              key={mode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onSubmit={handleSubmit}
              className="mt-6 space-y-4"
              noValidate
            >
              {isSignUp && (
                <>
                  <BoxReveal boxColor="#D95D24" duration={0.45} delay={0.05} width="100%">
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-xs font-semibold text-[#18181B]"
                      >
                        Student Name
                      </label>
                      <GlowInput className="mt-1.5">
                        <input
                          id="auth-name"
                          type="text"
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Rohan Sharma"
                          required
                          className="min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white px-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                        />
                      </GlowInput>
                    </div>
                  </BoxReveal>

                  <BoxReveal boxColor="#D95D24" duration={0.45} delay={0.1} width="100%">
                    <div>
                      <label
                        htmlFor="auth-username"
                        className="block text-xs font-semibold text-[#18181B]"
                      >
                        Username
                      </label>
                      <GlowInput className="mt-1.5">
                        <input
                          id="auth-username"
                          type="text"
                          autoComplete="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="rohan_cs25"
                          required
                          className="min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white px-3.5 font-mono text-sm text-[#18181B] placeholder:font-sans placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                        />
                      </GlowInput>
                      <p className="mt-1 text-[11px] text-[#57534E]">
                        3–50 characters: letters, numbers, underscores, dots, or hyphens.
                      </p>
                    </div>
                  </BoxReveal>
                </>
              )}

              <BoxReveal
                boxColor="#D95D24"
                duration={0.45}
                delay={isSignUp ? 0.14 : 0.08}
                width="100%"
              >
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-[#18181B]"
                  >
                    {isSignUp ? 'College / Email' : 'Email Address'}
                  </label>
                  <GlowInput className="mt-1.5">
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@college.edu"
                      required
                      className="min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white px-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                    />
                  </GlowInput>
                </div>
              </BoxReveal>

              <BoxReveal
                boxColor="#D95D24"
                duration={0.45}
                delay={isSignUp ? 0.18 : 0.14}
                width="100%"
              >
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

                  <GlowInput className="mt-1.5">
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={isSignUp ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        className="min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white pr-11 pl-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] items-center justify-center text-[#57534E] hover:text-[#18181B]"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </GlowInput>
                  {isSignUp && (
                    <p className="mt-1 text-[11px] text-[#57534E]">
                      Must be 8–72 characters.
                    </p>
                  )}
                </div>
              </BoxReveal>

              {isSignUp && (
                <BoxReveal boxColor="#D95D24" duration={0.45} delay={0.22} width="100%">
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-semibold text-[#18181B]"
                    >
                      Confirm Password
                    </label>
                    <GlowInput className="mt-1.5">
                      <div className="relative">
                        <input
                          id="auth-confirm-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                          className="min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white pr-11 pl-3.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          aria-label={
                            showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                          }
                          className="absolute top-0 right-0 inline-flex h-[44px] w-[44px] items-center justify-center text-[#57534E] hover:text-[#18181B]"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </GlowInput>
                  </div>
                </BoxReveal>
              )}

              {!isSignUp && (
                <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-xs text-[#57534E]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#E6E0D6] accent-[#D95D24]"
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
                  <p className="text-[11px] text-[#57534E]">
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
                className="group/btn relative inline-flex min-h-[44px] w-full items-center justify-between overflow-hidden rounded-lg bg-[#D95D24] px-5 py-3 text-sm font-medium text-white transition-colors duration-200 hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-65"
              >
                <span>{isSignUp ? 'Create Account' : 'Sign In'}</span>
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
                <BottomGradient />
              </button>
            </motion.form>
          </AnimatePresence>

          <p className="mt-6 text-center text-xs text-[#57534E]">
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
      </motion.div>
    </div>
  );
}
