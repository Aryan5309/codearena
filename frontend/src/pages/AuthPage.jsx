import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { requestPasswordResetOtp, resetPasswordWithOtp } from '../services/authService';
import { sanitizeNotificationTargetUrl } from '../utils/notificationUtils';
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

  // Sync active tab with route path and URL query (?mode=signup | /signup -> Create Account, ?mode=forgot -> Forgot Password)
  const rawMode = searchParams.get('mode');
  const mode =
    rawMode === 'forgot'
      ? 'forgot'
      : rawMode === 'signup' || (rawMode == null && location.pathname === '/signup')
        ? 'signup'
        : 'signin';
  const redirectTarget = sanitizeNotificationTargetUrl(location.state?.from) || '/home';

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  // Forgot-password OTP flow state
  const [resetStep, setResetStep] = useState('email'); // 'email' | 'otp' | 'done'
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resetUnavailable, setResetUnavailable] = useState(false);
  const [resetAccountMissing, setResetAccountMissing] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const switchMode = (nextMode) => {
    setErrorMessage('');
    setStatusMessage('');
    setResetUnavailable(false);
    setResetAccountMissing(false);
    if (nextMode === 'forgot') {
      setResetStep('email');
      setOtp('');
      setPassword('');
      setConfirmPassword('');
      setSearchParams({ mode: 'forgot' }, { state: location.state, replace: true });
      return;
    }
    setSearchParams(nextMode === 'signup' ? { mode: 'signup' } : { mode: 'login' }, {
      state: location.state,
      replace: true,
    });
  };

  const handleForgotPassword = () => {
    switchMode('forgot');
  };

  const handleSendResetOtp = async (event) => {
    if (event?.preventDefault) event.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setResetUnavailable(false);
    setResetAccountMissing(false);
    setLoading(true);
    try {
      const res = await requestPasswordResetOtp({ email });
      setStatusMessage(
        res?.message ||
          "If an active account exists for that email address, we've sent a 6-digit verification code from CodeArena.",
      );
      setResendCooldown(
        typeof res?.resendCooldownSeconds === 'number' ? res.resendCooldownSeconds : 60,
      );
      setResetStep('otp');
    } catch (error) {
      setErrorMessage(error.message || 'Unable to send verification code right now.');
      if (error.status === 503) {
        setResetUnavailable(true);
      } else if (error.status === 404) {
        setResetAccountMissing(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmResetPassword = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setLoading(true);
    try {
      const res = await resetPasswordWithOtp({
        email,
        otp,
        newPassword: password,
        confirmPassword,
      });
      setStatusMessage(
        res?.message ||
          'Your password has been reset successfully. You can now sign in with your new password.',
      );
      setPassword('');
      setConfirmPassword('');
      setOtp('');
      setResetStep('done');
    } catch (error) {
      setErrorMessage(error.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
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
  const isForgot = mode === 'forgot';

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
            <span>
              {isForgot
                ? 'Account Recovery'
                : isSignUp
                  ? 'Join the Arena'
                  : 'Welcome Back to the Arena'}
            </span>
          </div>

          <BoxReveal boxColor="#D95D24" duration={0.42} width="100%" immediate>
            <h1 className="mt-4 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#18181B] sm:text-[34px]">
              {isForgot
                ? 'Reset your password'
                : isSignUp
                  ? 'Create your account'
                  : 'Sign in to CodeArena'}
            </h1>
          </BoxReveal>

          <BoxReveal boxColor="#D95D24" duration={0.42} delay={0.05} width="100%" immediate>
            <p className="mt-2 max-w-prose font-sans text-[15px] font-normal leading-[1.68] text-[#44403C] sm:text-base">
              {isForgot
                ? 'Enter your email to receive a 6-digit verification code from CodeArena and set a new password.'
                : isSignUp
                  ? 'Register with your college email to track practice across subjects.'
                  : 'Enter your college credentials or student email to resume your coding journey.'}
            </p>
          </BoxReveal>

          {/* Animated Mode Switcher using shared Framer Motion layoutId pill */}
          {!isForgot && (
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
          )}

          <AnimatePresence mode="wait">
            {isForgot ? (
              <motion.div
                key={`forgot-${resetStep}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="mt-6 space-y-4"
              >
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#D95D24]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to Sign In</span>
                </button>

                {resetStep === 'done' ? (
                  <div className="space-y-4 rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-center">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-700" aria-hidden="true" />
                    <p className="text-sm font-semibold text-emerald-900">
                      Password Reset Successful
                    </p>
                    <p className="text-xs leading-relaxed text-emerald-800">{statusMessage}</p>
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#D95D24] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#C2410C]"
                    >
                      <span>Sign In with New Password</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : resetStep === 'email' ? (
                  <form onSubmit={handleSendResetOtp} className="space-y-4" noValidate>
                    <div>
                      <label
                        htmlFor="forgot-email"
                        className="block text-xs font-semibold text-[#18181B]"
                      >
                        Registered Email Address
                      </label>
                      <GlowInput className="mt-1.5">
                        <input
                          id="forgot-email"
                          name="email"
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

                    {errorMessage && (
                      <div
                        role="alert"
                        className="space-y-1.5 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                      >
                        <p>{errorMessage}</p>
                        {resetAccountMissing && (
                          <p className="text-[11px] text-rose-700">
                            New to CodeArena?{' '}
                            <button
                              type="button"
                              onClick={() => switchMode('signup')}
                              className="font-semibold text-[#D95D24] underline underline-offset-2 hover:text-[#18181B]"
                            >
                              Create an account
                            </button>
                          </p>
                        )}
                        {resetUnavailable && (
                          <p className="text-[11px] text-rose-700">
                            Need immediate help? Visit{' '}
                            <Link to="/contact" className="font-semibold underline">
                              Contact Support
                            </Link>
                            .
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="group/btn relative inline-flex min-h-[44px] w-full items-center justify-between overflow-hidden rounded-lg bg-[#D95D24] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-65"
                    >
                      <span>Send Verification Code</span>
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      )}
                      <BottomGradient />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmResetPassword} className="space-y-4" noValidate>
                    {statusMessage && (
                      <div
                        role="status"
                        className="flex items-start gap-2.5 rounded-md border border-[#E6E0D6] bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#18181B]"
                      >
                        <MailCheck
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#D95D24]"
                          aria-hidden="true"
                        />
                        <span>{statusMessage}</span>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="reset-otp"
                          className="block text-xs font-semibold text-[#18181B]"
                        >
                          6-Digit Verification Code (OTP)
                        </label>
                        <button
                          type="button"
                          disabled={loading || resendCooldown > 0}
                          onClick={handleSendResetOtp}
                          className="text-xs font-medium text-[#D95D24] hover:underline disabled:cursor-not-allowed disabled:text-[#A1A1AA] disabled:no-underline"
                        >
                          {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                        </button>
                      </div>
                      <GlowInput className="mt-1.5">
                        <input
                          id="reset-otp"
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          required
                          className="min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white px-3.5 text-center font-mono text-lg font-bold tracking-[0.35em] text-[#18181B] placeholder:font-normal placeholder:tracking-[0.2em] placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                        />
                      </GlowInput>
                    </div>

                    <div>
                      <label
                        htmlFor="reset-new-password"
                        className="block text-xs font-semibold text-[#18181B]"
                      >
                        New Password
                      </label>
                      <GlowInput className="mt-1.5">
                        <div className="relative">
                          <input
                            id="reset-new-password"
                            name="newPassword"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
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
                      <p className="mt-1 text-xs text-[#57534E]">Must be 8–72 characters.</p>
                    </div>

                    <div>
                      <label
                        htmlFor="reset-confirm-password"
                        className="block text-xs font-semibold text-[#18181B]"
                      >
                        Confirm New Password
                      </label>
                      <GlowInput className="mt-1.5">
                        <div className="relative">
                          <input
                            id="reset-confirm-password"
                            name="confirmPassword"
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
                              showConfirmPassword
                                ? 'Hide confirm password'
                                : 'Show confirm password'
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

                    {errorMessage && (
                      <p
                        role="alert"
                        className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                      >
                        {errorMessage}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="group/btn relative inline-flex min-h-[44px] w-full items-center justify-between overflow-hidden rounded-lg bg-[#D95D24] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-65"
                    >
                      <span>Reset Password</span>
                      {loading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      )}
                      <BottomGradient />
                    </button>
                  </form>
                )}
              </motion.div>
            ) : (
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
                  <BoxReveal boxColor="#D95D24" duration={0.35} delay={0.03} width="100%" immediate>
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
                          name="fullName"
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

                  <BoxReveal boxColor="#D95D24" duration={0.35} delay={0.06} width="100%" immediate>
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
                          name="username"
                          type="text"
                          autoComplete="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="rohan_cs25"
                          required
                          className="min-h-[44px] w-full rounded-[8px] border border-[#E6E0D6] bg-white px-3.5 font-mono text-sm text-[#18181B] placeholder:font-sans placeholder:text-[#A1A1AA] focus:border-[#D95D24] focus:outline-none"
                        />
                      </GlowInput>
                      <p className="mt-1 text-xs text-[#57534E]">
                        3–50 characters: letters, numbers, underscores, dots, or hyphens.
                      </p>
                    </div>
                  </BoxReveal>
                </>
              )}

              <BoxReveal
                boxColor="#D95D24"
                duration={0.35}
                delay={isSignUp ? 0.09 : 0.05}
                width="100%"
                immediate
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
                      name="email"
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
                duration={0.35}
                delay={isSignUp ? 0.12 : 0.08}
                width="100%"
                immediate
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
                        className="inline-flex min-h-[44px] items-center px-1 text-xs font-medium text-[#18181B] underline underline-offset-4 hover:text-[#D95D24]"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>

                  <GlowInput className="mt-1.5">
                    <div className="relative">
                      <input
                        id="auth-password"
                        name="password"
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
                    <p className="mt-1 text-xs text-[#57534E]">
                      Must be 8–72 characters.
                    </p>
                  )}
                </div>
              </BoxReveal>

              {isSignUp && (
                <BoxReveal boxColor="#D95D24" duration={0.35} delay={0.14} width="100%" immediate>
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
                          name="confirmPassword"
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
                <label htmlFor="auth-remember-me" className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs text-[#57534E]">
                  <input
                    id="auth-remember-me"
                    name="rememberMe"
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
            )}
          </AnimatePresence>

          {!isForgot && (
          <p className="mt-6 text-center text-xs text-[#57534E]">
            {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={() => switchMode(isSignUp ? 'signin' : 'signup')}
              className="inline-flex min-h-[44px] items-center px-1 font-semibold text-[#18181B] underline underline-offset-4 hover:text-[#D95D24]"
            >
              {isSignUp ? 'Sign in' : 'Sign up for free'}
            </button>
          </p>
          )}
        </div>
      </motion.div>
    </div>
  );
}
