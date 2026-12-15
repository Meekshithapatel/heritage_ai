import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Mail, User, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type AuthMode = 'login' | 'register' | 'reset';

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const { signInWithGoogle, loginWithEmail, registerWithEmail, resetPassword } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const formatAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed') || msg.includes('auth/configuration-not-found')) {
      return 'Email/Password sign-in is not enabled yet in Firebase Console. Please use Google Sign-In below, or enable Email/Password under Firebase Console > Authentication > Sign-in method.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Sign-in popup was closed before completion.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'Invalid email or password. Please verify your credentials.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Password must be at least 6 characters long.';
    }
    return msg;
  };

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email.trim(), password);
        onSuccess?.();
        onClose();
      } else if (mode === 'register') {
        await registerWithEmail(name.trim(), email.trim(), password);
        setNotice(
          'Account created! A verification email has been sent to your address—please verify your email before saving records to Firestore.',
        );
      } else {
        await resetPassword(email.trim());
        setNotice('Password reset instructions have been sent to your email address.');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="max-w-md w-full rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 sm:p-8 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#282521] dark:text-[#F3EDE2]">
              {mode === 'login'
                ? 'Researcher Sign In'
                : mode === 'register'
                  ? 'Create Researcher Account'
                  : 'Reset Password'}
            </h2>
            <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mt-1">
              Save analyses, annotate transcriptions, and submit for expert verification.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-2 rounded-lg hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Sign-In */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy}
          className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#251F1C] hover:bg-[#F2ECE1] dark:hover:bg-[#312925] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
        >
          <span className="w-4 h-4 inline-flex items-center justify-center font-bold text-[#542C32] dark:text-[#D4AC63]">
            G
          </span>
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#665E55] dark:text-[#B6ABA0]">
          <div className="h-px flex-1 bg-[#E3DACB] dark:bg-[#342B27]" />
          <span>or email credentials</span>
          <div className="h-px flex-1 bg-[#E3DACB] dark:bg-[#342B27]" />
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-800 dark:text-red-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 p-3 rounded-lg border border-emerald-300 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium mb-1.5">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#665E55]" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Ananya Rao"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#14110F] text-sm focus:outline-none focus:ring-2 focus:ring-[#C49A52]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#665E55]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="researcher@institute.org"
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#14110F] text-sm focus:outline-none focus:ring-2 focus:ring-[#C49A52]"
              />
            </div>
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="block text-xs font-medium mb-1.5">Password</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#665E55]" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#14110F] text-sm focus:outline-none focus:ring-2 focus:ring-[#C49A52]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {busy
              ? 'Processing...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#665E55] dark:text-[#B6ABA0]">
          {mode !== 'login' ? (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setNotice(null);
              }}
              className="hover:underline text-[#542C32] dark:text-[#D4AC63] font-medium cursor-pointer"
            >
              Back to Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setNotice(null);
              }}
              className="hover:underline text-[#542C32] dark:text-[#D4AC63] font-medium cursor-pointer"
            >
              Create an account
            </button>
          )}

          {mode === 'login' && (
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError(null);
                setNotice(null);
              }}
              className="hover:underline cursor-pointer"
            >
              Forgot password?
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
