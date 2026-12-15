import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileDown,
  Globe2,
  History,
  Info,
  Languages,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  RotateCcw,
  Save,
  ScanSearch,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { HERITAGE_SAMPLES } from '../data/heritageSamples';
import {
  analyzeInscriptionApi,
  GeminiUnavailableError,
  generateHistoricalContextApi,
  preprocessImageApi,
  retranslateInscriptionApi,
} from '../services/api';
import { saveInscriptionAnalysis, submitFeedback } from '../services/firestoreService';
import {
  SUPPORTED_SCRIPTS,
  type HeritageSample,
  type InscriptionAnalysisResult,
  type PreprocessOptions,
  type PreprocessResult,
} from '../types/heritage';
import { exportAnalysisToJson, exportAnalysisToPdf } from '../utils/pdfExport';
import { ImageComparisonSlider } from './ImageComparisonSlider';

interface ScannerWorkspaceProps {
  pendingSample: HeritageSample | null;
  onClearPendingSample: () => void;
  onOpenAuth: () => void;
  onSavedToCollection: () => void;
}

const DEFAULT_PREPROCESS: PreprocessOptions = {
  grayscale: true,
  denoise: true,
  contrastBoost: 1.35,
  adaptiveThreshold: false,
  sharpen: true,
  autoCrop: false,
  deskewAngle: 0,
};

function renderHighlightedText(text: string) {
  const parts = text.split(/(\[\?\]|\[\.\.\.\])/g);
  return parts.map((part, idx) => {
    if (part === '[?]') {
      return (
        <mark
          key={idx}
          className="px-1 py-0.5 rounded bg-amber-200/80 dark:bg-amber-900/60 text-amber-950 dark:text-amber-100 font-semibold"
          title="Uncertain character"
        >
          [?]
        </mark>
      );
    }
    if (part === '[...]') {
      return (
        <mark
          key={idx}
          className="px-1 py-0.5 rounded bg-stone-300/80 dark:bg-stone-700 text-stone-900 dark:text-stone-100 font-semibold"
          title="Damaged or unreadable region"
        >
          [...]
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ScannerWorkspace({
  pendingSample,
  onClearPendingSample,
  onOpenAuth,
  onSavedToCollection,
}: ScannerWorkspaceProps) {
  const { user, profile, incrementAnalyzedCount } = useAuth();
  const { t } = useI18n();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [dragOver, setDragOver] = useState(false);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  const [preprocessOpts, setPreprocessOpts] = useState<PreprocessOptions>(DEFAULT_PREPROCESS);
  const [preprocessResult, setPreprocessResult] = useState<PreprocessResult | null>(null);
  const [isPreprocessing, setIsPreprocessing] = useState(false);
  const [useEnhancedForAi, setUseEnhancedForAi] = useState(true);

  const [scriptHint, setScriptHint] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState<string>('');
  const [analysis, setAnalysis] = useState<InscriptionAnalysisResult | null>(null);
  const [demoPromptAvailable, setDemoPromptAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Manual Editing & Save State
  const [isEditingTranscription, setIsEditingTranscription] = useState(false);
  const [editedTranscription, setEditedTranscription] = useState('');
  const [recordTitle, setRecordTitle] = useState('');
  const [userNotes, setUserNotes] = useState('');
  const [copied, setCopied] = useState(false);
  const [isRetranslating, setIsRetranslating] = useState(false);
  const [isRefreshingHistory, setIsRefreshingHistory] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Feedback State
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState<'script' | 'transcription' | 'translation' | 'history' | 'general'>('transcription');
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const [activeResultTab, setActiveResultTab] = useState<'overview' | 'ocr' | 'translation' | 'history'>('overview');

  const runPreprocessing = async (imgDataUrl: string, opts: PreprocessOptions) => {
    setIsPreprocessing(true);
    setError(null);
    try {
      const res = await preprocessImageApi(imgDataUrl, opts);
      setPreprocessResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to preprocess image.');
    } finally {
      setIsPreprocessing(false);
    }
  };

  const loadSampleFromUrl = async (sample: HeritageSample) => {
    if (!sample.imageUrl) return;
    setError(null);
    setDemoPromptAvailable(false);
    setAnalysis(null);
    setSaveMessage(null);
    setUploadProgress(35);
    try {
      const resp = await fetch(sample.imageUrl);
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = String(reader.result || '');
        setOriginalImage(dataUrl);
        setFileName(`${sample.id}.jpg`);
        setRecordTitle(sample.title.replace(' (Educational Study Specimen)', ''));
        setScriptHint(sample.script);
        setUploadProgress(100);
        await runPreprocessing(dataUrl, preprocessOpts);
      };
      reader.readAsDataURL(blob);
    } catch {
      setError('Could not load sample image into scanner.');
      setUploadProgress(0);
    }
  };

  useEffect(() => {
    if (pendingSample) {
      loadSampleFromUrl(pendingSample);
      onClearPendingSample();
    }
  }, [pendingSample]);

  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
    }
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraStream]);

  const handleFileSelected = (file: File) => {
    setError(null);
    setDemoPromptAvailable(false);
    setSaveMessage(null);

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      setError('Unsupported file format. Please upload JPG, JPEG, PNG, or WebP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image exceeds the 10 MB size limit.');
      return;
    }

    setFileName(file.name);
    setRecordTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    setUploadProgress(25);

    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setUploadProgress(Math.min(95, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setUploadProgress(100);
      setOriginalImage(dataUrl);
      setAnalysis(null);
      await runPreprocessing(dataUrl, preprocessOpts);
    };
    reader.readAsDataURL(file);
  };

  const handleOpenCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      setCameraStream(stream);
      setCameraOpen(true);
    } catch {
      cameraInputRef.current?.click();
    }
  };

  const handleCaptureCamera = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    cameraStream?.getTracks().forEach((t) => t.stop());
    setCameraStream(null);
    setCameraOpen(false);
    setOriginalImage(dataUrl);
    setFileName(`camera-capture-${Date.now()}.jpg`);
    setRecordTitle(`Field Capture ${new Date().toLocaleDateString()}`);
    setUploadProgress(100);
    setAnalysis(null);
    await runPreprocessing(dataUrl, preprocessOpts);
  };

  const handleClearImage = () => {
    setOriginalImage(null);
    setPreprocessResult(null);
    setAnalysis(null);
    setFileName('');
    setUploadProgress(0);
    setError(null);
    setDemoPromptAvailable(false);
    setSaveMessage(null);
  };

  const handleAnalyze = async (demoMode = false) => {
    const targetImg =
      useEnhancedForAi && preprocessResult?.processedDataUrl
        ? preprocessResult.processedDataUrl
        : originalImage;

    if (!targetImg && !demoMode) {
      setError('Please upload or select an inscription image first.');
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setDemoPromptAvailable(false);
    setSaveMessage(null);

    try {
      setAnalysisStage('Preparing inscription plate...');
      await new Promise((r) => setTimeout(r, 150));
      setAnalysisStage(
        demoMode
          ? 'Loading clearly labelled illustrative specimen...'
          : 'Running Gemini multimodal epigraphy analysis...',
      );

      const res = await analyzeInscriptionApi(
        targetImg || '',
        scriptHint || undefined,
        demoMode,
      );
      setAnalysis(res);
      setEditedTranscription(res.transcription);
      if (!recordTitle.trim()) {
        setRecordTitle(`${res.detected_script} Inscription Study`);
      }
      setActiveResultTab('overview');
      if (!demoMode) {
        await incrementAnalyzedCount();
      }
    } catch (err) {
      if (err instanceof GeminiUnavailableError) {
        setDemoPromptAvailable(true);
        setError(
          err.code === 'GEMINI_UPSTREAM_BUSY'
            ? 'The Gemini AI model is currently experiencing temporary high demand. Please retry in a moment, or inspect a clearly labelled demo specimen.'
            : 'Live Gemini AI key is not configured on the server (Settings > Secrets). You can inspect a clearly labelled demo specimen below, or configure GEMINI_API_KEY for live vision analysis.',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Analysis failed.');
      }
    } finally {
      setIsAnalyzing(false);
      setAnalysisStage('');
    }
  };

  const handleCopyTranscription = async () => {
    if (!editedTranscription) return;
    await navigator.clipboard.writeText(editedTranscription);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleRetranslate = async () => {
    if (!analysis || !editedTranscription.trim()) return;
    setIsRetranslating(true);
    setError(null);
    setSaveMessage(null);
    try {
      const updated = await retranslateInscriptionApi(
        editedTranscription,
        analysis.transliteration,
        analysis.detected_language,
      );
      setAnalysis((prev) =>
        prev
          ? {
              ...prev,
              transcription: editedTranscription,
              transliteration: updated.transliteration || prev.transliteration,
              translation: updated.translation || prev.translation,
              word_by_word: updated.word_by_word || prev.word_by_word,
              important_terms: updated.important_terms || prev.important_terms,
              translation_notes: updated.translation_notes || prev.translation_notes,
              alternative_interpretations:
                updated.alternative_interpretations || prev.alternative_interpretations,
            }
          : null,
      );
      setSaveMessage('Translations and glossary updated from your transcription.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Re-translation failed.');
    } finally {
      setIsRetranslating(false);
    }
  };

  const handleRefreshHistory = async () => {
    if (!analysis || !editedTranscription.trim()) return;
    setIsRefreshingHistory(true);
    setError(null);
    setSaveMessage(null);
    try {
      const updated = await generateHistoricalContextApi(
        editedTranscription,
        analysis.detected_script,
        analysis.detected_language,
      );
      setAnalysis((prev) => (prev ? { ...prev, ...updated } : null));
      setSaveMessage('Historical interpretation refreshed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh historical interpretation.');
    } finally {
      setIsRefreshingHistory(false);
    }
  };

  const handleSaveToFirestore = async () => {
    if (!analysis) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!user.emailVerified) {
      setError('Please verify your email address before saving records to Firestore.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setSaveMessage(null);
    try {
      await saveInscriptionAnalysis({
        uid: user.uid,
        ownerName: profile?.displayName || user.displayName || 'Researcher',
        title: recordTitle.trim() || `${analysis.detected_script} Inscription`,
        imageDataUrl: originalImage || undefined,
        analysis,
        editedTranscription,
        userNotes,
      });
      setSaveMessage('Saved to your personal collection in Cloud Firestore.');
      onSavedToCollection();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save inscription.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (feedbackComment.trim().length < 3) return;
    try {
      await submitFeedback({
        ownerId: user.uid,
        category: feedbackCategory,
        rating: feedbackRating,
        comment: feedbackComment.trim(),
      });
      setFeedbackSent(true);
      setFeedbackComment('');
      setTimeout(() => {
        setFeedbackSent(false);
        setFeedbackOpen(false);
      }, 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit feedback.');
    }
  };

  // Direct standalone translation drawer (works even without image analysis)
  const [quickTranslateOpen, setQuickTranslateOpen] = useState(false);
  const [quickSourceText, setQuickSourceText] = useState('');
  const [quickTranslit, setQuickTranslit] = useState('');
  const [quickLang, setQuickLang] = useState('Prakrit / Sanskrit / Old Tamil');
  const [quickTranslating, setQuickTranslating] = useState(false);
  const [quickResult, setQuickResult] = useState<{
    transliteration?: string;
    translation?: Record<string, string>;
    translation_notes?: string;
  } | null>(null);

  const handleQuickTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSourceText.trim()) return;
    setQuickTranslating(true);
    setError(null);
    try {
      const res = await retranslateInscriptionApi(
        quickSourceText.trim(),
        quickTranslit.trim(),
        quickLang,
      );
      setQuickResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setQuickTranslating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DACB] dark:border-[#342B27] pb-5">
        <div>
          <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-1">
            Epigraphy Laboratory
          </p>
          <h2 className="font-display text-3xl font-semibold">AI Inscription Scanner</h2>
          <p className="text-sm text-[#665E55] dark:text-[#B6ABA0] mt-1">
            Upload a stone, pillar, copper-plate, or manuscript photograph, refine contrast, and run
            AI-assisted script &amp; translation analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQuickTranslateOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C49A52] text-[#542C32] dark:text-[#D4AC63] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" />
            {quickTranslateOpen ? 'Hide Text Translator' : 'Direct Text Translator'}
          </button>
          <span className="text-xs text-[#665E55] dark:text-[#B6ABA0] ml-1">
            Test specimens:
          </span>
          {HERITAGE_SAMPLES.filter((s) => Boolean(s.imageUrl))
            .slice(0, 3)
            .map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => loadSampleFromUrl(sample)}
                className="px-3 py-1.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] hover:border-[#C49A52] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                {sample.script}
              </button>
            ))}
        </div>
      </div>

      {/* Standalone Epigraphic Text Translator */}
      {quickTranslateOpen && (
        <form
          onSubmit={handleQuickTranslate}
          className="rounded-xl border border-[#C49A52]/60 bg-white dark:bg-[#1D1816] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl font-semibold">
              Direct Epigraphic Text Translator
            </h3>
            <button
              type="button"
              onClick={() => setQuickTranslateOpen(false)}
              className="p-1.5 rounded-lg hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block font-semibold mb-1">
                Ancient Inscription Text / Transcription
              </label>
              <textarea
                rows={2}
                required
                value={quickSourceText}
                onChange={(e) => setQuickSourceText(e.target.value)}
                placeholder="Paste Brahmi, Sanskrit, Prakrit, Old Tamil, Telugu, or Kannada text..."
                className="w-full p-2.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <div>
                <label className="block font-semibold mb-1">Transliteration (Optional)</label>
                <input
                  type="text"
                  value={quickTranslit}
                  onChange={(e) => setQuickTranslit(e.target.value)}
                  placeholder="devānampiyena piyadasina..."
                  className="w-full px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Source Language Hint</label>
                <input
                  type="text"
                  value={quickLang}
                  onChange={(e) => setQuickLang(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={quickTranslating}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {quickTranslating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Globe2 className="w-3.5 h-3.5" />
              )}
              {quickTranslating ? 'Translating...' : 'Translate into 6 Languages'}
            </button>
          </div>

          {quickResult?.translation && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-3 border-t border-[#E3DACB] dark:border-[#342B27] text-xs">
              {[
                { key: 'english', label: 'English' },
                { key: 'telugu', label: 'Telugu (తెలుగు)' },
                { key: 'hindi', label: 'Hindi (हिन्दी)' },
                { key: 'tamil', label: 'Tamil (தமிழ்)' },
                { key: 'kannada', label: 'Kannada (ಕನ್ನಡ)' },
                { key: 'malayalam', label: 'Malayalam (മലയാളം)' },
              ].map((langItem) => (
                <div
                  key={langItem.key}
                  className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#14110F] border border-[#E3DACB] dark:border-[#342B27]"
                >
                  <span className="font-semibold text-[#542C32] dark:text-[#D4AC63] block mb-1">
                    {langItem.label}
                  </span>
                  <p>{quickResult.translation?.[langItem.key] || '—'}</p>
                </div>
              ))}
            </div>
          )}
        </form>
      )}

      {/* Responsible AI Notice */}
      <div className="p-4 rounded-xl border border-[#C49A52]/50 bg-[#F2ECE1]/70 dark:bg-[#1D1816] flex items-start gap-3 text-xs text-[#282521] dark:text-[#F3EDE2]">
        <Info className="w-4 h-4 text-[#542C32] dark:text-[#D4AC63] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>AI Usage Disclaimer:</strong> Script classification, character transcription, and
          historical context generated here are preliminary AI-assisted interpretations rather than
          a custom-trained epigraphic OCR model. Verify uncertain readings with an epigraphist.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-red-300 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-sm text-red-900 dark:text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {demoPromptAvailable && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {originalImage && (
                <button
                  type="button"
                  onClick={() => handleAnalyze(false)}
                  disabled={isAnalyzing}
                  className="px-4 py-2 rounded-lg border border-[#542C32] bg-white dark:bg-[#1D1816] text-[#542C32] dark:text-[#D4AC63] text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Retry Live Analysis
                </button>
              )}
              <button
                type="button"
                onClick={() => handleAnalyze(true)}
                className="px-4 py-2 rounded-lg bg-[#542C32] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Run Clearly Labelled Demo Preview
              </button>
            </div>
          )}
        </div>
      )}

      {/* Upload & Preprocessing Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Upload + Comparison Viewer */}
        <div className="lg:col-span-7 space-y-5">
          {!originalImage ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleFileSelected(dropped);
              }}
              className={`rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                dragOver
                  ? 'border-[#542C32] bg-[#F2ECE1] dark:bg-[#251F1C]'
                  : 'border-[#D5C9B6] dark:border-[#3A302B] bg-white dark:bg-[#1D1816]'
              }`}
            >
              <UploadCloud className="w-10 h-10 mx-auto text-[#542C32] dark:text-[#D4AC63] mb-4" />
              <h3 className="font-display text-2xl font-semibold mb-2">
                Upload Ancient Inscription Photograph
              </h3>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] max-w-md mx-auto mb-6">
                Drag and drop a JPG, JPEG, PNG, or WebP photograph (up to 10 MB) from temple walls,
                rock edicts, pillars, copper plates, or manuscripts.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-sm font-medium cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4" />
                  Browse Image
                </button>
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#C49A52] text-[#542C32] dark:text-[#D4AC63] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] text-sm font-medium cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Capture Camera
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelected(file);
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelected(file);
                }}
              />
            </div>
          ) : (
            <div className="rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E3DACB] dark:border-[#342B27]">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate max-w-xs">{fileName}</p>
                  <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] font-mono-tabular">
                    Upload: {uploadProgress}%
                    {preprocessResult
                      ? ` · ${preprocessResult.width}×${preprocessResult.height}px · ${preprocessResult.processingTimeMs}ms`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] text-xs font-medium hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleClearImage}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileSelected(file);
                    }}
                  />
                </div>
              </div>

              {isPreprocessing ? (
                <div className="h-72 flex flex-col items-center justify-center gap-2 text-sm text-[#665E55] dark:text-[#B6ABA0]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#542C32] dark:text-[#D4AC63]" />
                  <span>Running server-side image preprocessing pipeline...</span>
                </div>
              ) : preprocessResult ? (
                <ImageComparisonSlider
                  originalUrl={originalImage}
                  enhancedUrl={preprocessResult.processedDataUrl}
                />
              ) : (
                <img
                  src={originalImage}
                  alt="Uploaded inscription"
                  referrerPolicy="no-referrer"
                  className="w-full h-72 object-contain rounded-lg bg-[#1D1816]"
                />
              )}

              {preprocessResult && preprocessResult.pipelineSteps.length > 0 && (
                <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                  <span className="font-medium text-[#282521] dark:text-[#F3EDE2]">
                    Active Pipeline:
                  </span>{' '}
                  {preprocessResult.pipelineSteps.join(' · ')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right: Preprocessing Controls & Analyze Trigger */}
        <div className="lg:col-span-5 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E3DACB] dark:border-[#342B27] pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#542C32] dark:text-[#D4AC63]" />
              <h3 className="font-display text-xl font-semibold">Image Preprocessing</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setPreprocessOpts(DEFAULT_PREPROCESS);
                if (originalImage) runPreprocessing(originalImage, DEFAULT_PREPROCESS);
              }}
              className="text-xs text-[#665E55] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              { key: 'grayscale', label: 'Grayscale Conversion' },
              { key: 'denoise', label: 'Noise Removal' },
              { key: 'sharpen', label: 'Edge Sharpening' },
              { key: 'adaptiveThreshold', label: 'Adaptive Thresholding' },
              { key: 'autoCrop', label: 'Auto Trim / Crop' },
            ].map((item) => {
              const checked = Boolean(preprocessOpts[item.key as keyof PreprocessOptions]);
              return (
                <label
                  key={item.key}
                  className="flex items-center gap-2 p-2.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] cursor-pointer hover:bg-[#F8F5EF] dark:hover:bg-[#251F1C]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = { ...preprocessOpts, [item.key]: e.target.checked };
                      setPreprocessOpts(next);
                      if (originalImage) runPreprocessing(originalImage, next);
                    }}
                    className="accent-[#542C32]"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>CLAHE Contrast Enhancement</span>
                <span className="font-mono-tabular">{preprocessOpts.contrastBoost.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={1}
                max={2.4}
                step={0.05}
                value={preprocessOpts.contrastBoost}
                onChange={(e) => {
                  const next = { ...preprocessOpts, contrastBoost: Number(e.target.value) };
                  setPreprocessOpts(next);
                }}
                onMouseUp={() => originalImage && runPreprocessing(originalImage, preprocessOpts)}
                onTouchEnd={() => originalImage && runPreprocessing(originalImage, preprocessOpts)}
                className="w-full accent-[#542C32]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Perspective / Deskew Rotation</span>
                <span className="font-mono-tabular">{preprocessOpts.deskewAngle}°</span>
              </div>
              <input
                type="range"
                min={-15}
                max={15}
                step={1}
                value={preprocessOpts.deskewAngle}
                onChange={(e) => {
                  const next = { ...preprocessOpts, deskewAngle: Number(e.target.value) };
                  setPreprocessOpts(next);
                }}
                onMouseUp={() => originalImage && runPreprocessing(originalImage, preprocessOpts)}
                onTouchEnd={() => originalImage && runPreprocessing(originalImage, preprocessOpts)}
                className="w-full accent-[#542C32]"
              />
            </div>

            {originalImage && (
              <button
                type="button"
                onClick={() => runPreprocessing(originalImage, preprocessOpts)}
                disabled={isPreprocessing}
                className="w-full py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] text-xs font-medium hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer disabled:opacity-50"
              >
                {isPreprocessing ? 'Applying Filters...' : 'Apply Preprocessing Filters'}
              </button>
            )}
          </div>

          <div className="pt-3 border-t border-[#E3DACB] dark:border-[#342B27] space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Optional Candidate Script Hint (Researcher Guide)
              </label>
              <select
                value={scriptHint}
                onChange={(e) => setScriptHint(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#14110F] text-xs focus:outline-none focus:ring-2 focus:ring-[#C49A52]"
              >
                <option value="">Auto-detect script via Gemini Vision</option>
                {SUPPORTED_SCRIPTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#665E55] dark:text-[#B6ABA0] cursor-pointer">
              <input
                type="checkbox"
                checked={useEnhancedForAi}
                onChange={(e) => setUseEnhancedForAi(e.target.checked)}
                className="accent-[#542C32]"
              />
              <span>Send enhanced preprocessed plate to AI analyzer</span>
            </label>

            <button
              type="button"
              onClick={() => handleAnalyze(false)}
              disabled={!originalImage || isAnalyzing}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{analysisStage || 'Analyzing...'}</span>
                </>
              ) : (
                <>
                  <ScanSearch className="w-4 h-4" />
                  <span>{t.analyzeBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Analysis Results Workbench */}
      {analysis && (
        <div className="rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 sm:p-8 space-y-6">
          {/* Demo Mode Banner if active */}
          {analysis.is_demo_mode && (
            <div className="p-3.5 rounded-lg border border-amber-400/70 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-950 dark:text-amber-100">
              <strong>DEMO MODE PREVIEW:</strong> This illustrative output is shown because server{' '}
              <code>GEMINI_API_KEY</code> is unconfigured. Do not cite demo readings as live AI
              analysis of your uploaded plate.
            </div>
          )}

          {/* Result Header & Action Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E3DACB] dark:border-[#342B27] pb-5">
            <div>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mb-1">
                Status: <strong className="text-[#542C32] dark:text-[#D4AC63]">{analysis.verification_status}</strong> ·{' '}
                Script: <strong>{analysis.detected_script}</strong> ({analysis.script_confidence}% preliminary) ·{' '}
                Language: <strong>{analysis.detected_language}</strong>
              </p>
              <input
                type="text"
                value={recordTitle}
                onChange={(e) => setRecordTitle(e.target.value)}
                aria-label="Inscription record title"
                className="font-display text-2xl sm:text-3xl font-semibold bg-transparent border-b border-transparent hover:border-[#E3DACB] focus:border-[#C49A52] focus:outline-none w-full max-w-xl"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveToFirestore}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving ? 'Saving...' : t.saveToArchive}
              </button>
              <button
                type="button"
                onClick={() => exportAnalysisToPdf(recordTitle || analysis.detected_script, analysis)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                {t.exportPdf}
              </button>
              <button
                type="button"
                onClick={() => exportAnalysisToJson(recordTitle || analysis.detected_script, analysis)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                JSON
              </button>
              <button
                type="button"
                onClick={() => setFeedbackOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E3DACB] dark:border-[#342B27] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Feedback
              </button>
            </div>
          </div>

          {saveMessage && (
            <div className="p-3 rounded-lg border border-emerald-300 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{saveMessage}</span>
            </div>
          )}

          {/* Inline Feedback Drawer */}
          {feedbackOpen && (
            <form
              onSubmit={handleSubmitFeedback}
              className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#251F1C] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider">
                  Submit Accuracy Feedback
                </h4>
                <div className="flex items-center gap-3 text-xs">
                  <select
                    value={feedbackCategory}
                    onChange={(e) => setFeedbackCategory(e.target.value as typeof feedbackCategory)}
                    className="px-2.5 py-1 rounded border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816]"
                  >
                    <option value="script">Script Classification</option>
                    <option value="transcription">OCR / Transcription</option>
                    <option value="translation">Translation</option>
                    <option value="history">Historical Context</option>
                    <option value="general">General</option>
                  </select>
                  <select
                    value={feedbackRating}
                    onChange={(e) => setFeedbackRating(Number(e.target.value))}
                    className="px-2.5 py-1 rounded border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816]"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} / 5 Rating
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <textarea
                rows={2}
                required
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                placeholder="Note misread characters, dialect nuances, or site context..."
                className="w-full p-2.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] text-xs"
              />
              <div className="flex items-center justify-between">
                {feedbackSent ? (
                  <span className="text-xs text-emerald-700 dark:text-emerald-300">
                    Feedback recorded. Thank you!
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#542C32] text-white text-xs font-medium cursor-pointer"
                >
                  Send Feedback
                </button>
              </div>
            </form>
          )}

          {/* Segmented Module Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F2ECE1] dark:bg-[#251F1C] w-fit">
            {[
              { id: 'overview', label: 'Script Classification', icon: ScanSearch },
              { id: 'ocr', label: 'OCR & Transcription', icon: Edit3 },
              { id: 'translation', label: 'Translations', icon: Languages },
              { id: 'history', label: 'Historical Context', icon: History },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveResultTab(tab.id as typeof activeResultTab)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeResultTab === tab.id
                      ? 'bg-white dark:bg-[#1D1816] text-[#542C32] dark:text-[#D4AC63] shadow-xs'
                      : 'text-[#665E55] dark:text-[#B6ABA0] hover:text-[#282521] dark:hover:text-[#F3EDE2]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: Script Classification */}
          {activeResultTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1">
                    Preliminary Script Prediction (Not Scientifically Validated)
                  </p>
                  <div className="flex items-baseline gap-4">
                    <h3 className="font-display text-3xl font-semibold text-[#542C32] dark:text-[#D4AC63]">
                      {analysis.detected_script}
                    </h3>
                    <span className="font-mono-tabular text-sm font-medium">
                      {analysis.script_confidence}% confidence
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-[#F2ECE1] dark:bg-[#251F1C] overflow-hidden">
                    <div
                      className="h-full bg-[#542C32] dark:bg-[#D4AC63]"
                      style={{ width: `${analysis.script_confidence}%` }}
                    />
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1.5">
                    Morphological Explanation
                  </h4>
                  <p className="text-sm leading-relaxed">{analysis.script_explanation}</p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1.5">
                    Alternative Candidate Scripts
                  </h4>
                  <p className="text-sm">
                    {analysis.possible_scripts.length > 0
                      ? analysis.possible_scripts.join(' · ')
                      : 'No secondary candidates ranked.'}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4 border-t lg:border-t-0 lg:border-l border-[#E3DACB] dark:border-[#342B27] pt-5 lg:pt-0 lg:pl-6">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-2">
                    Researcher Notes (Saved to Collection)
                  </h4>
                  <textarea
                    rows={4}
                    value={userNotes}
                    onChange={(e) => setUserNotes(e.target.value)}
                    placeholder="Record monument location, lighting angle, estampage number, or archival notes..."
                    className="w-full p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] text-xs"
                  />
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1.5">
                    Observed Limitations
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#665E55] dark:text-[#B6ABA0] list-disc pl-4">
                    {analysis.limitations.map((lim, i) => (
                      <li key={i}>{lim}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: OCR & Transcription */}
          {activeResultTab === 'ocr' && (
            <div className="space-y-6">
              <div className="p-3.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#251F1C] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span>
                  <strong>Methodology Notice:</strong> {analysis.ocr_methodology_note}
                </span>
                <span className="font-mono-tabular font-semibold whitespace-nowrap shrink-0">
                  OCR Confidence: {analysis.ocr_confidence}%
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0]">
                      Extracted Transcription (Uncertain glyphs highlighted)
                    </h4>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyTranscription}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E3DACB] dark:border-[#342B27] text-xs hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingTranscription((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E3DACB] dark:border-[#342B27] text-xs hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        {isEditingTranscription ? 'Done Editing' : 'Edit Text'}
                      </button>
                    </div>
                  </div>

                  {isEditingTranscription ? (
                    <div className="space-y-2">
                      <textarea
                        rows={6}
                        value={editedTranscription}
                        onChange={(e) => setEditedTranscription(e.target.value)}
                        className="w-full p-4 rounded-lg border border-[#C49A52] bg-[#F8F5EF] dark:bg-[#14110F] font-mono text-sm leading-relaxed"
                      />
                      <div className="flex items-center justify-between text-xs text-[#665E55] dark:text-[#B6ABA0]">
                        <span>Compare against original AI extraction below or re-translate your correction.</span>
                        <button
                          type="button"
                          onClick={handleRetranslate}
                          disabled={isRetranslating}
                          className="px-3 py-1.5 rounded-lg bg-[#542C32] text-white font-medium cursor-pointer disabled:opacity-50"
                        >
                          {isRetranslating ? 'Translating...' : 'Re-translate Edited Text'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F] font-mono text-sm leading-loose whitespace-pre-wrap">
                      {editedTranscription
                        ? renderHighlightedText(editedTranscription)
                        : 'No directly legible characters could be extracted.'}
                    </div>
                  )}

                  {editedTranscription !== analysis.transcription && (
                    <div className="p-3 rounded-lg border border-[#E3DACB] dark:border-[#342B27] text-xs">
                      <span className="font-semibold block mb-1">Original AI Extraction:</span>
                      <span className="font-mono text-[#665E55] dark:text-[#B6ABA0] whitespace-pre-wrap">
                        {analysis.transcription}
                      </span>
                    </div>
                  )}

                  {/* Line-by-line table */}
                  {analysis.line_by_line.length > 0 && (
                    <div className="pt-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-2">
                        Line-by-Line Breakdown
                      </h4>
                      <div className="divide-y divide-[#E3DACB] dark:divide-[#342B27] border border-[#E3DACB] dark:border-[#342B27] rounded-lg overflow-hidden">
                        {analysis.line_by_line.map((line) => (
                          <div key={line.lineNumber} className="p-3 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-tabular font-semibold">
                                Line {line.lineNumber}
                              </span>
                              <span className="font-mono-tabular text-[#665E55] dark:text-[#B6ABA0]">
                                {line.confidence}% confidence
                                {line.hasDamageOrUncertainty ? ' · Uncertain / Damaged' : ''}
                              </span>
                            </div>
                            <p className="font-mono text-sm">{renderHighlightedText(line.text)}</p>
                            <p className="italic text-[#665E55] dark:text-[#B6ABA0]">
                              {line.transliteration}
                            </p>
                            {line.notes && (
                              <p className="text-[11px] text-[#665E55] dark:text-[#B6ABA0]">
                                Note: {line.notes}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Uncertain & Damaged Regions Sidebar */}
                <div className="lg:col-span-5 space-y-5 border-t lg:border-t-0 lg:border-l border-[#E3DACB] dark:border-[#342B27] pt-5 lg:pt-0 lg:pl-6">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-2">
                      Uncertain Characters
                    </h4>
                    {analysis.uncertain_characters.length > 0 ? (
                      <ul className="space-y-1.5 text-xs">
                        {analysis.uncertain_characters.map((ch, idx) => (
                          <li
                            key={idx}
                            className="px-2.5 py-1.5 rounded bg-amber-100/70 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100"
                          >
                            {ch}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                        No specific uncertain tokens flagged.
                      </p>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-2">
                      Damaged or Unreadable Regions
                    </h4>
                    {analysis.damaged_regions.length > 0 ? (
                      <ul className="space-y-1.5 text-xs list-disc pl-4 text-[#665E55] dark:text-[#B6ABA0]">
                        {analysis.damaged_regions.map((region, idx) => (
                          <li key={idx}>{region}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                        No major surface lacunae recorded.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Translation Module */}
          {activeResultTab === 'translation' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                  Transcription, Romanized transliteration, and modern translations are separated to
                  preserve epigraphic fidelity.
                </p>
                <button
                  type="button"
                  onClick={handleRetranslate}
                  disabled={isRetranslating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] text-xs font-medium hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer disabled:opacity-50"
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  {isRetranslating ? 'Updating Translations...' : 'Re-translate from Edited Text'}
                </button>
              </div>

              {/* Clean Comparison Panels */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] block mb-1.5">
                    Original Inscription
                  </span>
                  <p className="font-mono text-sm whitespace-pre-wrap">
                    {editedTranscription || '—'}
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF] dark:bg-[#14110F]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] block mb-1.5">
                    Transliteration (Romanized)
                  </span>
                  <p className="text-sm italic whitespace-pre-wrap">
                    {analysis.transliteration || '—'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { label: 'English Translation', text: analysis.translation.english },
                  { label: 'Telugu Translation (తెలుగు)', text: analysis.translation.telugu },
                  { label: 'Hindi Translation (हिन्दी)', text: analysis.translation.hindi },
                  { label: 'Tamil Translation (தமிழ்)', text: analysis.translation.tamil },
                  { label: 'Kannada Translation (ಕನ್ನಡ)', text: analysis.translation.kannada },
                  { label: 'Malayalam Translation (മലയാളം)', text: analysis.translation.malayalam },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#14110F]"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#542C32] dark:text-[#D4AC63] block mb-1.5">
                      {item.label}
                    </span>
                    <p className="text-sm leading-relaxed">
                      {item.text || 'Insufficient evidence for reliable rendering.'}
                    </p>
                  </div>
                ))}
              </div>

              {/* Word-by-Word Glossary */}
              {analysis.word_by_word.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-2">
                    Word-by-Word Meaning &amp; Lexicon
                  </h4>
                  <div className="overflow-x-auto border border-[#E3DACB] dark:border-[#342B27] rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F2ECE1] dark:bg-[#251F1C]">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Term</th>
                          <th className="py-2.5 px-3 font-semibold">Transliteration</th>
                          <th className="py-2.5 px-3 font-semibold">Meaning</th>
                          <th className="py-2.5 px-3 font-semibold">Epigraphic Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3DACB] dark:divide-[#342B27]">
                        {analysis.word_by_word.map((w, i) => (
                          <tr key={i}>
                            <td className="py-2.5 px-3 font-mono">{w.term}</td>
                            <td className="py-2.5 px-3 italic">{w.transliteration}</td>
                            <td className="py-2.5 px-3">{w.meaning}</td>
                            <td className="py-2.5 px-3 text-[#665E55] dark:text-[#B6ABA0]">
                              {w.historicalNote || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <h4 className="font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1.5">
                    Uncertainty Notes &amp; Important Terms
                  </h4>
                  <p className="leading-relaxed mb-2">{analysis.translation_notes || 'None noted.'}</p>
                  {analysis.important_terms.length > 0 && (
                    <p className="text-[#542C32] dark:text-[#D4AC63]">
                      Key terms: {analysis.important_terms.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <h4 className="font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1.5">
                    Alternative Interpretations
                  </h4>
                  {analysis.alternative_interpretations.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-1">
                      {analysis.alternative_interpretations.map((alt, idx) => (
                        <li key={idx}>{alt}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[#665E55] dark:text-[#B6ABA0]">
                      No alternative readings proposed.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Historical Interpretation */}
          {activeResultTab === 'history' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#665E55] dark:text-[#B6ABA0]">
                  Historical interpretation is cautious and separates probable hypotheses from
                  unknown archaeological provenance.
                </p>
                <button
                  type="button"
                  onClick={handleRefreshHistory}
                  disabled={isRefreshingHistory}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3DACB] dark:border-[#342B27] text-xs font-medium hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {isRefreshingHistory ? 'Refreshing...' : 'Refresh Historical Context'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <span className="text-xs uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] block mb-1">
                    Possible Period / Dynasty
                  </span>
                  <p className="font-medium">{analysis.possible_period}</p>
                </div>
                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <span className="text-xs uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] block mb-1">
                    Possible Geographical Origin
                  </span>
                  <p className="font-medium">{analysis.possible_region}</p>
                </div>
              </div>

              <div className="space-y-4 text-sm leading-relaxed">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1">
                    Historical Background
                  </h4>
                  <p>{analysis.historical_context}</p>
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1">
                    Social, Political &amp; Cultural Significance
                  </h4>
                  <p>{analysis.social_political_significance || analysis.cultural_significance}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <h4 className="font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-2">
                    Identifiable Personalities
                  </h4>
                  <p>
                    {analysis.possible_personalities.length > 0
                      ? analysis.possible_personalities.join(' · ')
                      : 'None definitively identifiable.'}
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <h4 className="font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-2">
                    Religious / Cultural References
                  </h4>
                  <p>
                    {analysis.religious_cultural_references.length > 0
                      ? analysis.religious_cultural_references.join(' · ')
                      : 'None explicitly observed.'}
                  </p>
                </div>

                <div className="p-4 rounded-lg border border-[#E3DACB] dark:border-[#342B27]">
                  <h4 className="font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-2">
                    Historical Keywords
                  </h4>
                  <p>
                    {analysis.historical_keywords.length > 0
                      ? analysis.historical_keywords.join(' · ')
                      : '—'}
                  </p>
                </div>
              </div>

              {analysis.research_references.length > 0 && (
                <div className="pt-4 border-t border-[#E3DACB] dark:border-[#342B27]">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    Suggested Epigraphic References
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[#665E55] dark:text-[#B6ABA0]">
                    {analysis.research_references.map((ref, idx) => (
                      <li key={idx}>{ref}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="max-w-xl w-full rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold">Camera Inscription Capture</h3>
              <button
                type="button"
                onClick={() => {
                  cameraStream?.getTracks().forEach((t) => t.stop());
                  setCameraStream(null);
                  setCameraOpen(false);
                }}
                className="p-1.5 rounded-lg hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-72 rounded-lg bg-black object-cover"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={handleCaptureCamera}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#542C32] text-white text-sm font-semibold cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                Capture Frame
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
