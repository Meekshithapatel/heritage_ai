import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { CheckCircle2, ShieldAlert, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../firebase';
import {
  expertVerifyInscription,
  fetchPendingExpertReviewQueue,
  fetchVerifiedArchive,
} from '../services/firestoreService';
import type { SavedInscription } from '../types/heritage';

export function ExpertVerificationView() {
  const { user, profile, isExpert, isAdmin } = useAuth();
  const [queue, setQueue] = useState<SavedInscription[]>([]);
  const [verifiedArchive, setVerifiedArchive] = useState<SavedInscription[]>([]);
  const [selected, setSelected] = useState<SavedInscription | null>(null);
  const [loading, setLoading] = useState(false);

  // Reviewer edit state
  const [reviewTranscription, setReviewTranscription] = useState('');
  const [reviewEnglish, setReviewEnglish] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewRefs, setReviewRefs] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Admin grant expert modal
  const [grantUid, setGrantUid] = useState('');
  const [grantName, setGrantName] = useState('');
  const [grantSpecialty, setGrantSpecialty] = useState('Indian Epigraphy');
  const [grantSuccess, setGrantSuccess] = useState<string | null>(null);

  const loadQueues = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const verified = await fetchVerifiedArchive();
      setVerifiedArchive(verified);
      if (isExpert) {
        const pending = await fetchPendingExpertReviewQueue();
        setQueue(pending);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueues();
  }, [user, isExpert]);

  const openReviewerItem = (item: SavedInscription) => {
    setSelected(item);
    setReviewTranscription(item.editedTranscription ?? item.transcription);
    setReviewEnglish(item.translation?.english || '');
    setReviewNotes(item.expertNotes || '');
    setReviewRefs((item.expertReferences || []).join('\n'));
    setNotice(null);
  };

  const handleApprove = async (status: 'Expert Verified' | 'AI Generated') => {
    if (!selected || !user || !isExpert) return;
    setBusy(true);
    setNotice(null);
    try {
      await expertVerifyInscription(
        selected.id,
        user.uid,
        profile?.displayName || user.displayName || 'Authorized Epigraphist',
        {
          editedTranscription: reviewTranscription,
          translation: {
            ...selected.translation,
            english: reviewEnglish,
          },
          verificationStatus: status,
          expertNotes: reviewNotes,
          expertReferences: reviewRefs
            .split('\n')
            .map((r) => r.trim())
            .filter(Boolean),
        },
      );
      setNotice(`Record marked as "${status}".`);
      await loadQueues();
    } finally {
      setBusy(false);
    }
  };

  const handleGrantExpert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !user || !grantUid.trim()) return;
    setGrantSuccess(null);
    const uid = grantUid.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    await setDoc(doc(db, 'experts', uid), {
      uid,
      displayName: grantName.trim() || 'Epigraphy Reviewer',
      specialty: grantSpecialty.trim(),
      active: true,
      grantedBy: user.uid,
      createdAt: serverTimestamp(),
    });
    setGrantSuccess(`Authorized expert reviewer access granted for UID ${uid}.`);
    setGrantUid('');
    setGrantName('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DACB] dark:border-[#342B27] pb-5">
        <div>
          <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-1">
            Scholarly Peer Review
          </p>
          <h2 className="font-display text-3xl font-semibold">Expert Verification Console</h2>
          <p className="text-sm text-[#665E55] dark:text-[#B6ABA0] mt-1">
            Role-protected verification workflow separating preliminary AI drafts from verified
            epigraphic records.
          </p>
        </div>

        <div className="text-xs font-medium px-3.5 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] inline-flex items-center gap-2">
          {isExpert ? (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Authorized Reviewer ({isAdmin ? 'Admin' : 'Expert'})</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 text-[#C49A52]" />
              <span>Standard Researcher (Read-Only Verification)</span>
            </>
          )}
        </div>
      </div>

      {!isExpert && (
        <div className="p-5 rounded-xl border border-[#C49A52]/60 bg-[#F2ECE1]/70 dark:bg-[#1D1816] text-xs leading-relaxed">
          <strong>Access Policy:</strong> Standard users may submit their own analyses for review from
          My Collection, but cannot self-verify inscriptions. Only authorized epigraphists or the
          platform administrator can mark records as <em>Expert Verified</em>.
        </div>
      )}

      {/* Admin Expert Assignment */}
      {isAdmin && (
        <form
          onSubmit={handleGrantExpert}
          className="p-5 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <UserPlus className="w-4 h-4 text-[#542C32] dark:text-[#D4AC63]" />
            <span>Administrator: Authorize Expert Epigraphist</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              value={grantUid}
              onChange={(e) => setGrantUid(e.target.value)}
              placeholder="Reviewer Firebase UID"
              className="px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]"
            />
            <input
              type="text"
              required
              value={grantName}
              onChange={(e) => setGrantName(e.target.value)}
              placeholder="Reviewer Full Name"
              className="px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={grantSpecialty}
                onChange={(e) => setGrantSpecialty(e.target.value)}
                placeholder="Specialty"
                className="flex-1 px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#542C32] text-white font-semibold cursor-pointer whitespace-nowrap"
              >
                Authorize
              </button>
            </div>
          </div>
          {grantSuccess && (
            <p className="text-xs text-emerald-700 dark:text-emerald-300">{grantSuccess}</p>
          )}
        </form>
      )}

      {/* Pending Queue for Experts */}
      {isExpert && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-5 space-y-3">
            <h3 className="font-display text-xl font-semibold">
              Pending Expert Review ({queue.length})
            </h3>
            {loading ? (
              <p className="text-xs text-[#665E55]">Loading review queue...</p>
            ) : queue.length === 0 ? (
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                No inscriptions currently awaiting expert review.
              </p>
            ) : (
              <div className="divide-y divide-[#E3DACB] dark:divide-[#342B27]">
                {queue.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openReviewerItem(item)}
                    className={`w-full text-left py-3 px-2 rounded-lg transition-colors cursor-pointer ${
                      selected?.id === item.id ? 'bg-[#F2ECE1] dark:bg-[#251F1C]' : ''
                    }`}
                  >
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                      {item.detectedScript} · Submitted by {item.ownerName}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 space-y-4">
            {!selected ? (
              <p className="text-sm text-[#665E55] dark:text-[#B6ABA0]">
                Select a pending submission from the left queue to inspect uncertain characters,
                correct transcription or translation, attach scholarly citations, and verify.
              </p>
            ) : (
              <>
                <div className="border-b border-[#E3DACB] dark:border-[#342B27] pb-3">
                  <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                    {selected.detectedScript} · Confidence {selected.scriptConfidence}%
                  </p>
                  <h3 className="font-display text-2xl font-semibold">{selected.title}</h3>
                </div>

                {notice && (
                  <div className="p-3 rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{notice}</span>
                  </div>
                )}

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">
                      Reviewed Transcription (Correct uncertain characters)
                    </label>
                    <textarea
                      rows={4}
                      value={reviewTranscription}
                      onChange={(e) => setReviewTranscription(e.target.value)}
                      className="w-full p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] font-mono text-sm"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">
                      Approved English Translation
                    </label>
                    <textarea
                      rows={3}
                      value={reviewEnglish}
                      onChange={(e) => setReviewEnglish(e.target.value)}
                      className="w-full p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">
                      Epigraphist Notes &amp; Paleographic Rationale
                    </label>
                    <textarea
                      rows={2}
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      className="w-full p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">
                      Historical / Corpus References (one per line)
                    </label>
                    <textarea
                      rows={2}
                      value={reviewRefs}
                      onChange={(e) => setReviewRefs(e.target.value)}
                      placeholder="Epigraphia Indica Vol. ..."
                      className="w-full p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleApprove('AI Generated')}
                    className="px-4 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] text-xs font-medium cursor-pointer"
                  >
                    Return to Author
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleApprove('Expert Verified')}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-xs font-semibold cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Mark as Expert Verified
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Community Expert-Verified Archive */}
      <div className="rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 space-y-4">
        <h3 className="font-display text-xl font-semibold">
          Expert Verified Community Archive ({verifiedArchive.length})
        </h3>
        {verifiedArchive.length === 0 ? (
          <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
            No records have been marked Expert Verified yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {verifiedArchive.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27] space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#542C32] dark:text-[#D4AC63]">
                    {item.detectedScript} · Expert Verified
                  </span>
                  <span className="text-[#665E55] dark:text-[#B6ABA0]">
                    Reviewer: {item.verifiedByName || 'Verified Epigraphist'}
                  </span>
                </div>
                <h4 className="font-display text-lg font-semibold">{item.title}</h4>
                <p className="font-mono text-xs bg-[#F8F5EF] dark:bg-[#14110F] p-2.5 rounded">
                  {item.editedTranscription || item.transcription}
                </p>
                <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                  {item.translation?.english}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
