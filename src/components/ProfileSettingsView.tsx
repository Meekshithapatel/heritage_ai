import React, { useState } from 'react';
import { CheckCircle2, LogOut, Moon, Sun } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { useTheme } from '../contexts/ThemeContext';
import { LANGUAGE_LABELS, type SupportedLanguageCode } from '../types/heritage';

interface ProfileSettingsViewProps {
  onOpenAuth: () => void;
}

export function ProfileSettingsView({ onOpenAuth }: ProfileSettingsViewProps) {
  const { user, profile, isAdmin, isExpert, updateUserPreferences, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { lang, setLang } = useI18n();

  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || '',
  );
  const [prefLang, setPrefLang] = useState<SupportedLanguageCode>(
    profile?.preferredLanguage || lang,
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      setLang(prefLang);
      if (user) {
        await updateUserPreferences(displayName, prefLang);
      }
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="border-b border-[#E3DACB] dark:border-[#342B27] pb-5">
        <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-1">
          Account &amp; Preferences
        </p>
        <h2 className="font-display text-3xl font-semibold">Researcher Profile</h2>
      </div>

      <div className="rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 space-y-6">
        {user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E3DACB] dark:border-[#342B27]">
            <div>
              <p className="text-base font-semibold">
                {profile?.displayName || user.displayName || 'Researcher'}
              </p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                {user.email} · {user.emailVerified ? 'Verified Account' : 'Email Unverified'} ·{' '}
                Role: {isAdmin ? 'Administrator' : isExpert ? 'Expert Reviewer' : 'Researcher'}
              </p>
              <p className="text-[11px] font-mono text-[#665E55] dark:text-[#B6ABA0] mt-1">
                UID: {user.uid}
              </p>
            </div>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Secure Logout
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#E3DACB] dark:border-[#342B27]">
            <div>
              <p className="text-sm font-semibold">Guest Session</p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                Sign in to sync your profile and saved inscriptions across sessions.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 rounded-lg bg-[#542C32] text-white text-xs font-semibold cursor-pointer"
            >
              Sign In
            </button>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {user && (
            <div>
              <label className="block font-semibold mb-1.5">Researcher Display Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] text-sm"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold mb-1.5">Interface Language</label>
            <select
              value={prefLang}
              onChange={(e) => setPrefLang(e.target.value as SupportedLanguageCode)}
              className="w-full px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] text-sm"
            >
              {Object.entries(LANGUAGE_LABELS).map(([code, meta]) => (
                <option key={code} value={code}>
                  {meta.label} ({meta.native})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="font-semibold">Appearance Theme</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#D4AC63]" /> : <Moon className="w-4 h-4" />}
              <span>{isDark ? 'Switch to Ivory Light' : 'Switch to Obsidian Dark'}</span>
            </button>
          </div>

          {saved && (
            <div className="p-2.5 rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Preferences saved.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </div>
    </div>
  );
}
