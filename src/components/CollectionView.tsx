import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FileDown,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { deleteInscriptionRecord, updateUserInscription } from '../services/firestoreService';
import { SUPPORTED_SCRIPTS, type SavedInscription } from '../types/heritage';
import { exportAnalysisToJson, exportAnalysisToPdf } from '../utils/pdfExport';

interface CollectionViewProps {
  inscriptions: SavedInscription[];
  onOpenScanner: () => void;
  onOpenAuth: () => void;
}

export function CollectionView({
  inscriptions,
  onOpenScanner,
  onOpenAuth,
}: CollectionViewProps) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [scriptFilter, setScriptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selected, setSelected] = useState<SavedInscription | null>(null);

  // Edit form inside detail panel
  const [editTitle, setEditTitle] = useState('');
  const [editTranscription, setEditTranscription] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const openDetail = (item: SavedInscription) => {
    setSelected(item);
    setEditTitle(item.title);
    setEditTranscription(item.editedTranscription ?? item.transcription);
    setEditNotes(item.userNotes || '');
    setMessage(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inscriptions.filter((item) => {
      const matchesScript = scriptFilter === 'All' || item.detectedScript === scriptFilter;
      const matchesStatus = statusFilter === 'All' || item.verificationStatus === statusFilter;
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.detectedScript.toLowerCase().includes(q) ||
        item.detectedLanguage.toLowerCase().includes(q) ||
        (item.editedTranscription || item.transcription).toLowerCase().includes(q) ||
        new Date(item.createdAt).toLocaleDateString().toLowerCase().includes(q);
      return matchesScript && matchesStatus && matchesSearch;
    });
  }, [inscriptions, search, scriptFilter, statusFilter]);

  const handleSaveEdits = async (submitForReview = false) => {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      await updateUserInscription(selected.id, {
        title: editTitle.trim() || selected.title,
        editedTranscription: editTranscription,
        userNotes: editNotes,
        verificationStatus: submitForReview ? 'Pending Expert Review' : undefined,
      });
      setMessage(
        submitForReview
          ? 'Submitted for authorized expert epigraphist review.'
          : 'Changes saved to Firestore.',
      );
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              title: editTitle.trim() || prev.title,
              editedTranscription: editTranscription,
              userNotes: editNotes,
              verificationStatus: submitForReview
                ? 'Pending Expert Review'
                : prev.verificationStatus,
            }
          : null,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteInscriptionRecord(id);
      if (selected?.id === id) setSelected(null);
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="p-10 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] text-center space-y-4">
        <h2 className="font-display text-3xl font-semibold">My Inscription Collection</h2>
        <p className="text-sm text-[#665E55] dark:text-[#B6ABA0] max-w-md mx-auto">
          Sign in with your Google or researcher account to store analyzed inscriptions, annotate
          readings, export archival PDFs, and request expert verification.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 rounded-lg bg-[#542C32] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In to Access Collection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DACB] dark:border-[#342B27] pb-5">
        <div>
          <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-1">
            Personal Research Archive
          </p>
          <h2 className="font-display text-3xl font-semibold">My Collection</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#665E55]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search script, language, date..."
              className="pl-9 pr-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] text-xs w-56"
            />
          </div>

          <select
            value={scriptFilter}
            onChange={(e) => setScriptFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] text-xs"
          >
            <option value="All">All Scripts</option>
            {SUPPORTED_SCRIPTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] text-xs"
          >
            <option value="All">All Statuses</option>
            <option value="AI Generated">AI Generated</option>
            <option value="Pending Expert Review">Pending Expert Review</option>
            <option value="Expert Verified">Expert Verified</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-xl border border-dashed border-[#E3DACB] dark:border-[#342B27] text-center space-y-3">
          <p className="text-sm font-medium">No matching inscriptions in your collection</p>
          <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
            Run an analysis in the AI Scanner and save it to build your personal epigraphy archive.
          </p>
          <button
            type="button"
            onClick={onOpenScanner}
            className="px-4 py-2 rounded-lg bg-[#542C32] text-white text-xs font-semibold cursor-pointer"
          >
            Go to AI Scanner
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] overflow-hidden flex flex-col justify-between"
            >
              <div>
                {item.thumbnailUrl && (
                  <div className="h-40 bg-[#F2ECE1] dark:bg-[#251F1C] overflow-hidden">
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 space-y-2">
                  <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                    {item.detectedScript} · {item.verificationStatus}
                  </p>
                  <h3 className="font-display text-xl font-semibold leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] line-clamp-2 font-mono">
                    {item.editedTranscription || item.transcription || 'No extracted text'}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3 border-t border-[#E3DACB] dark:border-[#342B27] flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => openDetail(item)}
                  className="inline-flex items-center gap-1 font-semibold text-[#542C32] dark:text-[#D4AC63] hover:underline cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Inspect &amp; Edit
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportAnalysisToPdf(item.title, item)}
                    title="Export PDF"
                    className="p-1.5 rounded hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    title="Delete record"
                    className="p-1.5 rounded text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail & Edit Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="max-w-3xl w-full max-h-[90vh] overflow-y-auto rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 sm:p-8 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E3DACB] dark:border-[#342B27] pb-4">
              <div>
                <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mb-1">
                  {selected.detectedScript} ({selected.scriptConfidence}%) · {selected.verificationStatus}
                </p>
                <h3 className="font-display text-2xl font-semibold">{selected.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-lg hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {message && (
              <div className="p-3 rounded-lg border border-emerald-300 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            {selected.verificationStatus === 'Expert Verified' && (
              <div className="p-3 rounded-lg border border-[#C49A52] bg-[#F2ECE1]/70 dark:bg-[#251F1C] text-xs">
                <strong>Expert Verified Record:</strong> Verified by{' '}
                {selected.verifiedByName || 'Authorized Epigraphist'}. Verified records are locked
                against unilateral owner edits to preserve scholarly integrity.
                {selected.expertNotes && <p className="mt-1">{selected.expertNotes}</p>}
              </div>
            )}

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Title</label>
                <input
                  type="text"
                  disabled={selected.verificationStatus === 'Expert Verified'}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Transcription</label>
                <textarea
                  rows={4}
                  disabled={selected.verificationStatus === 'Expert Verified'}
                  value={editTranscription}
                  onChange={(e) => setEditTranscription(e.target.value)}
                  className="w-full p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] font-mono text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Personal Research Notes</label>
                <textarea
                  rows={3}
                  disabled={selected.verificationStatus === 'Expert Verified'}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] text-xs disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <span className="font-semibold block mb-1">English Translation</span>
                  <p>{selected.translation?.english || '—'}</p>
                </div>
                <div className="p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <span className="font-semibold block mb-1">Historical Context</span>
                  <p>{selected.historicalContext || '—'}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E3DACB] dark:border-[#342B27]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportAnalysisToPdf(selected.title, selected)}
                  className="px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] text-xs font-medium cursor-pointer"
                >
                  Export PDF
                </button>
                <button
                  type="button"
                  onClick={() => exportAnalysisToJson(selected.title, selected)}
                  className="px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] text-xs font-medium cursor-pointer"
                >
                  Export JSON
                </button>
              </div>

              {selected.verificationStatus !== 'Expert Verified' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSaveEdits(false)}
                    className="px-4 py-2 rounded-lg border border-[#542C32] text-[#542C32] dark:text-[#D4AC63] text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Save Changes
                  </button>
                  {selected.verificationStatus === 'AI Generated' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveEdits(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#542C32] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Submit for Expert Review
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
