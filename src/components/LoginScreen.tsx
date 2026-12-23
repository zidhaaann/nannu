import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';

interface LoginScreenProps {
  mode: 'login' | 'unlock';
  emailHint?: string;
  onLogin: (email: string, password: string) => Promise<void>;
  onUnlock: (secretKey: string, rememberInSession: boolean) => Promise<void>;
  onSignOut?: () => void;
  error: string | null;
  loading: boolean;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  mode,
  emailHint,
  onLogin,
  onUnlock,
  onSignOut,
  error,
  loading,
}) => {
  const [email, setEmail] = useState(emailHint ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [secretKey, setSecretKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [rememberSession, setRememberSession] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onLogin(email.trim(), password);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUnlock(secretKey, rememberSession);
  };

  return (
    <div className="min-h-dvh w-full bg-neutral-50 dark:bg-black flex items-center justify-center p-4">
      <div className="w-full max-w-[380px]">
        {/* Neutral, discreet branding before unlock */}
        <div className="bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-neutral-800 rounded-3xl p-7 shadow-xl shadow-black/5 dark:shadow-none">
          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-14 h-14 rounded-2xl ig-gradient-bg flex items-center justify-center shadow-lg shadow-pink-500/20 mb-4">
              {mode === 'login' ? (
                <Lock className="w-7 h-7 text-white" strokeWidth={2.2} />
              ) : (
                <KeyRound className="w-7 h-7 text-white" strokeWidth={2.2} />
              )}
            </div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
              {mode === 'login' ? 'Private Access' : 'Unlock Encryption'}
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5 max-w-[260px]">
              {mode === 'login'
                ? 'Authorized members only. No public signup.'
                : 'Enter your shared secret key to decrypt messages in your browser.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-600 dark:text-red-300 text-center">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-3">
              <div>
                <label className="sr-only" htmlFor="login-email">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full px-4 py-3 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-pink-500/50 transition"
                />
              </div>

              <div className="relative">
                <label className="sr-only" htmlFor="login-password">
                  Password
                </label>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full px-4 py-3 pr-11 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-pink-500/50 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 rounded-xl ig-send-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition shadow-md shadow-fuchsia-500/20"
              >
                {loading ? (
                  <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleUnlockSubmit} className="space-y-3">
              {emailHint && (
                <div className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] flex items-center justify-between text-xs">
                  <span className="text-neutral-500 dark:text-neutral-400 truncate">
                    {emailHint}
                  </span>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="text-pink-500 font-medium hover:underline shrink-0 ml-2"
                    >
                      Switch
                    </button>
                  )}
                </div>
              )}

              <div className="relative">
                <label className="sr-only" htmlFor="secret-key">
                  Shared Secret Key
                </label>
                <input
                  id="secret-key"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  autoFocus
                  required
                  minLength={6}
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  placeholder="Shared secret key (E2EE)"
                  className="w-full px-4 py-3 pr-11 rounded-xl bg-neutral-100 dark:bg-[#1a1a1a] border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1"
                  aria-label={showKey ? 'Hide key' : 'Show key'}
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <label className="flex items-center gap-2.5 px-1 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="w-4 h-4 rounded accent-pink-500"
                />
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  Keep unlocked for this browser tab session only
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 rounded-xl ig-send-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition shadow-md shadow-fuchsia-500/20"
              >
                {loading ? (
                  <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Unlock Messages</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        <div className="mt-5 flex flex-col items-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>AES-256-GCM end-to-end encrypted · TLS secured</span>
          </div>
          <span>Password hashed server-side · Key never leaves device</span>
        </div>
      </div>
    </div>
  );
};
