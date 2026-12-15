import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  Compass,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  ScanSearch,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { CollectionView } from './components/CollectionView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpertVerificationView } from './components/ExpertVerificationView';
import { HeritageExplorer } from './components/HeritageExplorer';
import { LandingPage } from './components/LandingPage';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { ScannerWorkspace } from './components/ScannerWorkspace';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { I18nProvider, useI18n } from './contexts/I18nContext';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
import { subscribeUserInscriptions } from './services/firestoreService';
import {
  LANGUAGE_LABELS,
  type HeritageSample,
  type SavedInscription,
  type SupportedLanguageCode,
} from './types/heritage';

type ActiveRoute =
  | 'landing'
  | 'dashboard'
  | 'scanner'
  | 'explorer'
  | 'collection'
  | 'verification'
  | 'profile';

function HeritageShell() {
  const { user, authReady, profile, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { lang, setLang, t } = useI18n();

  const [route, setRoute] = useState<ActiveRoute>('landing');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingSample, setPendingSample] = useState<HeritageSample | null>(null);
  const [inscriptions, setInscriptions] = useState<SavedInscription[]>([]);

  useEffect(() => {
    if (!authReady || !user) {
      setInscriptions([]);
      return;
    }
    const unsub = subscribeUserInscriptions(user.uid, (items) => {
      setInscriptions(items);
    });
    return unsub;
  }, [authReady, user?.uid]);

  const navigate = (next: ActiveRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadSampleInScanner = (sample: HeritageSample) => {
    setPendingSample(sample);
    navigate('scanner');
  };

  if (route === 'landing') {
    return (
      <>
        <LandingPage
          isSignedIn={Boolean(user)}
          onGetStarted={() => navigate('scanner')}
          onExploreHeritage={() => navigate('explorer')}
          onOpenScanner={() => navigate('scanner')}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={() => navigate('dashboard')}
        />
      </>
    );
  }

  const navItems: Array<{ id: ActiveRoute; label: string; icon: typeof ScanSearch }> = [
    { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
    { id: 'scanner', label: t.navScanner, icon: ScanSearch },
    { id: 'explorer', label: t.navExplorer, icon: Compass },
    { id: 'collection', label: t.navCollection, icon: Archive },
    { id: 'verification', label: t.navReview, icon: ShieldCheck },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen flex bg-[#F8F5EF] dark:bg-[#14110F] text-[#282521] dark:text-[#F3EDE2]">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816]">
        <div className="h-16 px-6 flex items-center justify-between border-b border-[#E3DACB] dark:border-[#342B27]">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="font-display text-2xl font-semibold text-[#542C32] dark:text-[#D4AC63] whitespace-nowrap cursor-pointer"
          >
            Heritage AI
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#542C32] text-white'
                    : 'text-[#665E55] dark:text-[#B6ABA0] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] hover:text-[#282521] dark:hover:text-[#F3EDE2]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-[#E3DACB] dark:border-[#342B27]">
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#665E55] dark:text-[#B6ABA0] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>Landing Overview</span>
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-[#E3DACB] dark:border-[#342B27] space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <select
              aria-label="Select interface language"
              value={lang}
              onChange={(e) => setLang(e.target.value as SupportedLanguageCode)}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] text-xs"
            >
              {Object.entries(LANGUAGE_LABELS).map(([code, meta]) => (
                <option key={code} value={code}>
                  {meta.native}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#D4AC63]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {user ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="min-w-0">
                <p className="font-semibold truncate">
                  {profile?.displayName || user.displayName || 'Researcher'}
                </p>
                <p className="text-[11px] text-[#665E55] dark:text-[#B6ABA0] truncate">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                title={t.signOut}
                className="p-2 rounded-lg hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] text-[#542C32] dark:text-[#D4AC63] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-[#542C32] text-white font-semibold cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              {t.signIn}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-[#E3DACB] dark:border-[#342B27] bg-white/95 dark:bg-[#1D1816]/95 backdrop-blur-xs flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="font-display text-xl font-semibold text-[#542C32] dark:text-[#D4AC63] whitespace-nowrap"
          >
            Heritage AI
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C]"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#D4AC63]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open navigation menu"
              className="p-2 rounded-lg hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    route === item.id ? 'bg-[#542C32] text-white' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            {!user && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAuthModalOpen(true);
                }}
                className="w-full py-2.5 rounded-lg bg-[#542C32] text-white text-sm font-semibold"
              >
                {t.signIn}
              </button>
            )}
          </div>
        )}

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {route === 'dashboard' && (
                <DashboardView
                  inscriptions={inscriptions}
                  onOpenScanner={() => navigate('scanner')}
                  onOpenCollection={() => navigate('collection')}
                  onOpenExplorer={() => navigate('explorer')}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}
              {route === 'scanner' && (
                <ScannerWorkspace
                  pendingSample={pendingSample}
                  onClearPendingSample={() => setPendingSample(null)}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onSavedToCollection={() => navigate('collection')}
                />
              )}
              {route === 'explorer' && (
                <HeritageExplorer onLoadSampleInScanner={handleLoadSampleInScanner} />
              )}
              {route === 'collection' && (
                <CollectionView
                  inscriptions={inscriptions}
                  onOpenScanner={() => navigate('scanner')}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}
              {route === 'verification' && <ExpertVerificationView />}
              {route === 'profile' && (
                <ProfileSettingsView onOpenAuth={() => setAuthModalOpen(true)} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <HeritageShell />
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
