import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Archive, Compass, FileCheck2, Plus, ScanSearch } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { SUPPORTED_SCRIPTS, type SavedInscription } from '../types/heritage';

interface DashboardViewProps {
  inscriptions: SavedInscription[];
  onOpenScanner: () => void;
  onOpenCollection: () => void;
  onOpenExplorer: () => void;
  onOpenAuth: () => void;
}

const CHART_COLORS = ['#542C32', '#C49A52', '#7E4A52', '#9C783B', '#3E2025'];

export function DashboardView({
  inscriptions,
  onOpenScanner,
  onOpenCollection,
  onOpenExplorer,
  onOpenAuth,
}: DashboardViewProps) {
  const { user, profile } = useAuth();

  const stats = useMemo(() => {
    const savedCount = inscriptions.length;
    const totalAnalyzed = Math.max(profile?.totalAnalyzed ?? 0, savedCount);
    const verifiedCount = inscriptions.filter(
      (i) => i.verificationStatus === 'Expert Verified',
    ).length;
    const pendingCount = inscriptions.filter(
      (i) => i.verificationStatus === 'Pending Expert Review',
    ).length;
    return { savedCount, totalAnalyzed, verifiedCount, pendingCount };
  }, [inscriptions, profile]);

  const scriptDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of inscriptions) {
      counts.set(item.detectedScript, (counts.get(item.detectedScript) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([script, count]) => ({
      script,
      count,
    }));
  }, [inscriptions]);

  const translationCoverage = useMemo(() => {
    let english = 0;
    let telugu = 0;
    let hindi = 0;
    let tamil = 0;
    let kannada = 0;
    let malayalam = 0;
    for (const item of inscriptions) {
      if (item.translation?.english) english++;
      if (item.translation?.telugu) telugu++;
      if (item.translation?.hindi) hindi++;
      if (item.translation?.tamil) tamil++;
      if (item.translation?.kannada) kannada++;
      if (item.translation?.malayalam) malayalam++;
    }
    return [
      { language: 'English', count: english },
      { language: 'Telugu', count: telugu },
      { language: 'Hindi', count: hindi },
      { language: 'Tamil', count: tamil },
      { language: 'Kannada', count: kannada },
      { language: 'Malayalam', count: malayalam },
    ];
  }, [inscriptions]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3DACB] dark:border-[#342B27] pb-5">
        <div>
          <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-1">
            Researcher Overview
          </p>
          <h2 className="font-display text-3xl font-semibold">
            {user ? `Welcome, ${profile?.displayName || user.displayName || 'Researcher'}` : 'Research Dashboard'}
          </h2>
          <p className="text-sm text-[#665E55] dark:text-[#B6ABA0] mt-1">
            Live epigraphic workspace metrics computed directly from your Firestore records.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenScanner}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Inscription Scan
        </button>
      </div>

      {!user && (
        <div className="p-5 rounded-xl border border-[#C49A52]/60 bg-[#F2ECE1]/70 dark:bg-[#1D1816] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-semibold">Sign in to persist your research</h3>
            <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mt-1">
              You can scan inscriptions right away, or sign in with Google to save records, track
              history, and submit transcriptions for expert review.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 rounded-lg bg-[#542C32] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          {
            label: 'Total Inscriptions Analyzed',
            value: stats.totalAnalyzed,
            sub: 'Completed AI runs',
            icon: ScanSearch,
          },
          {
            label: 'Saved Collection',
            value: stats.savedCount,
            sub: 'Stored in Firestore',
            icon: Archive,
          },
          {
            label: 'Expert Verified',
            value: stats.verifiedCount,
            sub: `${stats.pendingCount} pending review`,
            icon: FileCheck2,
          },
          {
            label: 'Supported Script Categories',
            value: SUPPORTED_SCRIPTS.length,
            sub: 'Indic epigraphic focus',
            icon: Compass,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="p-5 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816]"
            >
              <div className="flex items-center justify-between text-[#665E55] dark:text-[#B6ABA0] mb-3">
                <span className="text-xs font-medium">{kpi.label}</span>
                <Icon className="w-4 h-4 text-[#542C32] dark:text-[#D4AC63]" />
              </div>
              <p className="font-mono-tabular text-3xl font-semibold text-[#282521] dark:text-[#F3EDE2]">
                {kpi.value}
              </p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mt-1">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Analytics Charts (Real Data) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816]">
          <h3 className="font-display text-xl font-semibold mb-1">
            Saved Inscriptions by Detected Script
          </h3>
          <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mb-4">
            Distribution across your archived Firestore records.
          </p>

          {scriptDistribution.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scriptDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3DACB" />
                  <XAxis dataKey="script" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {scriptDistribution.map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-[#E3DACB] dark:border-[#342B27] rounded-lg p-6">
              <p className="text-sm font-medium mb-1">No saved analyses yet</p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mb-4">
                Analyze and save an inscription in the Scanner to populate script analytics.
              </p>
              <button
                type="button"
                onClick={onOpenScanner}
                className="px-4 py-2 rounded-lg bg-[#542C32] text-white text-xs font-medium cursor-pointer"
              >
                Open Scanner
              </button>
            </div>
          )}
        </div>

        <div className="p-6 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816]">
          <h3 className="font-display text-xl font-semibold mb-1">
            Translation Language Coverage
          </h3>
          <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mb-4">
            Number of saved records containing translations per modern language.
          </p>

          {inscriptions.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={translationCoverage} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E3DACB" />
                  <XAxis dataKey="language" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#C49A52" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-[#E3DACB] dark:border-[#342B27] rounded-lg p-6">
              <p className="text-sm font-medium mb-1">Translation history is empty</p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mb-4">
                Explore educational samples or scan an inscription to generate multilingual outputs.
              </p>
              <button
                type="button"
                onClick={onOpenExplorer}
                className="px-4 py-2 rounded-lg border border-[#C49A52] text-[#542C32] dark:text-[#D4AC63] text-xs font-medium cursor-pointer"
              >
                Explore Heritage Specimens
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recent Analysis Activity */}
      <div className="rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-xl font-semibold">Recent Analysis History</h3>
          {inscriptions.length > 0 && (
            <button
              type="button"
              onClick={onOpenCollection}
              className="text-xs font-semibold text-[#542C32] dark:text-[#D4AC63] hover:underline cursor-pointer"
            >
              View All Saved Records
            </button>
          )}
        </div>

        {inscriptions.length === 0 ? (
          <p className="text-sm text-[#665E55] dark:text-[#B6ABA0]">
            No saved records found in your account yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E3DACB] dark:divide-[#342B27]">
            {inscriptions.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                    {item.detectedScript} ({item.scriptConfidence}%) · {item.detectedLanguage} ·{' '}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#542C32] dark:text-[#D4AC63]">
                  {item.verificationStatus}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
