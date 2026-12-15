import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import type {
  FeedbackEntry,
  InscriptionAnalysisResult,
  SavedInscription,
  TranslationBundle,
  VerificationStatus,
} from '../types/heritage';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export async function createCompressedThumbnail(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 480;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const jpeg = canvas.toDataURL('image/jpeg', 0.72);
      resolve(jpeg.length <= 115000 ? jpeg : canvas.toDataURL('image/jpeg', 0.5).slice(0, 115000));
    };
    img.onerror = () => resolve('');
    img.src = dataUrl;
  });
}

async function uploadOrCompressThumbnail(
  uid: string,
  inscriptionId: string,
  imageDataUrl?: string,
): Promise<string> {
  if (!imageDataUrl) return '';
  if (imageDataUrl.startsWith('/src/assets/')) {
    return imageDataUrl;
  }
  const compressed = await createCompressedThumbnail(imageDataUrl);
  if (!compressed) return '';

  try {
    const storageRef = ref(storage, `inscriptions/${uid}/${inscriptionId}.jpg`);
    await uploadString(storageRef, compressed, 'data_url');
    const url = await getDownloadURL(storageRef);
    return url.slice(0, 2000);
  } catch {
    // Fallback to compact JPEG thumbnail under 115KB if Storage bucket is not provisioned for CORS
    return compressed;
  }
}

function docToSavedInscription(id: string, data: Record<string, unknown>): SavedInscription {
  const toIso = (val: unknown): string => {
    if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
      return (val as { toDate: () => Date }).toDate().toISOString();
    }
    if (typeof val === 'string') return val;
    return new Date().toISOString();
  };

  return {
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Researcher'),
    title: String(data.title || 'Untitled Inscription'),
    thumbnailUrl: data.thumbnailUrl ? String(data.thumbnailUrl) : undefined,
    detectedScript: String(data.detectedScript || 'Unknown / Uncertain Script'),
    scriptConfidence: Number(data.scriptConfidence || 0),
    possibleScripts: Array.isArray(data.possibleScripts) ? data.possibleScripts.map(String) : [],
    detectedLanguage: String(data.detectedLanguage || 'Uncertain'),
    transcription: String(data.transcription || ''),
    editedTranscription: data.editedTranscription ? String(data.editedTranscription) : undefined,
    transliteration: String(data.transliteration || ''),
    translation: (data.translation as TranslationBundle) || {
      english: '',
      telugu: '',
      hindi: '',
    },
    uncertainCharacters: Array.isArray(data.uncertainCharacters)
      ? data.uncertainCharacters.map(String)
      : [],
    historicalContext: String(data.historicalContext || ''),
    possiblePeriod: String(data.possiblePeriod || ''),
    possibleRegion: String(data.possibleRegion || ''),
    culturalSignificance: String(data.culturalSignificance || ''),
    limitations: Array.isArray(data.limitations) ? data.limitations.map(String) : [],
    verificationStatus:
      (data.verificationStatus as VerificationStatus) || 'AI Generated',
    userNotes: data.userNotes ? String(data.userNotes) : undefined,
    expertNotes: data.expertNotes ? String(data.expertNotes) : undefined,
    expertReferences: Array.isArray(data.expertReferences)
      ? data.expertReferences.map(String)
      : undefined,
    verifiedByUid: data.verifiedByUid ? String(data.verifiedByUid) : undefined,
    verifiedByName: data.verifiedByName ? String(data.verifiedByName) : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function saveInscriptionAnalysis(params: {
  uid: string;
  ownerName: string;
  title: string;
  imageDataUrl?: string;
  analysis: InscriptionAnalysisResult;
  editedTranscription?: string;
  userNotes?: string;
}): Promise<string> {
  const id = sanitizeId(`ins_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `inscriptions/${id}`;
  const thumbnailUrl = await uploadOrCompressThumbnail(params.uid, id, params.imageDataUrl);

  const payload = {
    id,
    ownerId: params.uid,
    ownerName: (params.ownerName || 'Researcher').slice(0, 120),
    title: (params.title.trim() || `${params.analysis.detected_script} Specimen`).slice(0, 160),
    thumbnailUrl,
    detectedScript: params.analysis.detected_script.slice(0, 100),
    scriptConfidence: Math.min(100, Math.max(0, Math.round(params.analysis.script_confidence))),
    possibleScripts: params.analysis.possible_scripts.slice(0, 6).map((s) => s.slice(0, 100)),
    detectedLanguage: (params.analysis.detected_language || 'Uncertain').slice(0, 100),
    transcription: params.analysis.transcription.slice(0, 8000),
    editedTranscription: (params.editedTranscription ?? params.analysis.transcription).slice(0, 8000),
    transliteration: params.analysis.transliteration.slice(0, 8000),
    translation: {
      english: (params.analysis.translation.english || '').slice(0, 6000),
      telugu: (params.analysis.translation.telugu || '').slice(0, 6000),
      hindi: (params.analysis.translation.hindi || '').slice(0, 6000),
      tamil: (params.analysis.translation.tamil || '').slice(0, 6000),
      kannada: (params.analysis.translation.kannada || '').slice(0, 6000),
      malayalam: (params.analysis.translation.malayalam || '').slice(0, 6000),
    },
    uncertainCharacters: params.analysis.uncertain_characters.slice(0, 40).map((c) => c.slice(0, 120)),
    historicalContext: params.analysis.historical_context.slice(0, 6000),
    possiblePeriod: params.analysis.possible_period.slice(0, 200),
    possibleRegion: params.analysis.possible_region.slice(0, 200),
    culturalSignificance: params.analysis.cultural_significance.slice(0, 4000),
    limitations: params.analysis.limitations.slice(0, 15).map((l) => l.slice(0, 300)),
    verificationStatus: 'AI Generated' as VerificationStatus,
    userNotes: (params.userNotes || '').slice(0, 3000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'inscriptions', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserInscription(
  id: string,
  updates: {
    title?: string;
    editedTranscription?: string;
    translation?: TranslationBundle;
    userNotes?: string;
    verificationStatus?: 'AI Generated' | 'Pending Expert Review';
  },
): Promise<void> {
  const path = `inscriptions/${id}`;
  const cleanUpdates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) cleanUpdates.title = updates.title.slice(0, 160);
  if (updates.editedTranscription !== undefined) {
    cleanUpdates.editedTranscription = updates.editedTranscription.slice(0, 8000);
  }
  if (updates.translation !== undefined) {
    cleanUpdates.translation = {
      english: (updates.translation.english || '').slice(0, 6000),
      telugu: (updates.translation.telugu || '').slice(0, 6000),
      hindi: (updates.translation.hindi || '').slice(0, 6000),
      tamil: (updates.translation.tamil || '').slice(0, 6000),
      kannada: (updates.translation.kannada || '').slice(0, 6000),
      malayalam: (updates.translation.malayalam || '').slice(0, 6000),
    };
  }
  if (updates.userNotes !== undefined) cleanUpdates.userNotes = updates.userNotes.slice(0, 3000);
  if (updates.verificationStatus !== undefined) {
    cleanUpdates.verificationStatus = updates.verificationStatus;
  }

  try {
    await updateDoc(doc(db, 'inscriptions', id), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function expertVerifyInscription(
  id: string,
  reviewerUid: string,
  reviewerName: string,
  updates: {
    editedTranscription: string;
    translation: TranslationBundle;
    verificationStatus: VerificationStatus;
    expertNotes: string;
    expertReferences: string[];
  },
): Promise<void> {
  const path = `inscriptions/${id}`;
  try {
    await updateDoc(doc(db, 'inscriptions', id), {
      editedTranscription: updates.editedTranscription.slice(0, 8000),
      translation: {
        english: (updates.translation.english || '').slice(0, 6000),
        telugu: (updates.translation.telugu || '').slice(0, 6000),
        hindi: (updates.translation.hindi || '').slice(0, 6000),
        tamil: (updates.translation.tamil || '').slice(0, 6000),
        kannada: (updates.translation.kannada || '').slice(0, 6000),
        malayalam: (updates.translation.malayalam || '').slice(0, 6000),
      },
      verificationStatus: updates.verificationStatus,
      expertNotes: updates.expertNotes.slice(0, 3000),
      expertReferences: updates.expertReferences.slice(0, 15).map((r) => r.slice(0, 240)),
      verifiedByUid: reviewerUid,
      verifiedByName: reviewerName.slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInscriptionRecord(id: string): Promise<void> {
  const path = `inscriptions/${id}`;
  try {
    await deleteDoc(doc(db, 'inscriptions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserInscriptions(
  uid: string,
  onData: (items: SavedInscription[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'inscriptions'), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => docToSavedInscription(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'inscriptions');
    },
  );
}

export async function fetchPendingExpertReviewQueue(): Promise<SavedInscription[]> {
  const q = query(
    collection(db, 'inscriptions'),
    where('verificationStatus', '==', 'Pending Expert Review'),
    limit(50),
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => docToSavedInscription(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inscriptions');
  }
}

export async function fetchVerifiedArchive(): Promise<SavedInscription[]> {
  const q = query(
    collection(db, 'inscriptions'),
    where('verificationStatus', '==', 'Expert Verified'),
    limit(50),
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => docToSavedInscription(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inscriptions');
  }
}

export async function submitFeedback(entry: {
  ownerId: string;
  inscriptionId?: string;
  category: FeedbackEntry['category'];
  rating: number;
  comment: string;
}): Promise<void> {
  const id = sanitizeId(`fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `feedback/${id}`;
  try {
    await setDoc(doc(db, 'feedback', id), {
      id,
      ownerId: entry.ownerId,
      inscriptionId: (entry.inscriptionId || '').slice(0, 128),
      category: entry.category,
      rating: Math.min(5, Math.max(1, Math.round(entry.rating))),
      comment: entry.comment.trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
