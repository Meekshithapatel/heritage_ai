export type ScriptCategory =
  | 'Brahmi'
  | 'Tamil-Brahmi'
  | 'Grantha'
  | 'Devanagari'
  | 'Telugu-Kannada'
  | 'Ancient Telugu'
  | 'Ancient Kannada'
  | 'Vatteluttu'
  | 'Unknown / Uncertain Script';

export type VerificationStatus =
  | 'AI Generated'
  | 'Pending Expert Review'
  | 'Expert Verified';

export type SupportedLanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml';

export interface PreprocessOptions {
  grayscale: boolean;
  denoise: boolean;
  contrastBoost: number; // 1.0 to 2.4
  adaptiveThreshold: boolean;
  sharpen: boolean;
  autoCrop: boolean;
  deskewAngle: number; // -15 to 15 degrees
}

export interface PreprocessResult {
  processedDataUrl: string;
  width: number;
  height: number;
  pipelineSteps: string[];
  processingTimeMs: number;
}

export interface TranslationBundle {
  english: string;
  telugu: string;
  hindi: string;
  tamil?: string;
  kannada?: string;
  malayalam?: string;
}

export interface LineTranscription {
  lineNumber: number;
  text: string;
  transliteration: string;
  confidence: number;
  hasDamageOrUncertainty: boolean;
  notes?: string;
}

export interface WordGlossaryItem {
  term: string;
  transliteration: string;
  meaning: string;
  historicalNote?: string;
}

export interface InscriptionAnalysisResult {
  detected_script: string;
  script_confidence: number;
  possible_scripts: string[];
  script_explanation: string;
  detected_language: string;
  transcription: string;
  line_by_line: LineTranscription[];
  ocr_confidence: number;
  ocr_methodology_note: string;
  transliteration: string;
  translation: TranslationBundle;
  word_by_word: WordGlossaryItem[];
  important_terms: string[];
  translation_notes: string;
  alternative_interpretations: string[];
  uncertain_characters: string[];
  damaged_regions: string[];
  historical_context: string;
  possible_period: string;
  possible_region: string;
  possible_personalities: string[];
  religious_cultural_references: string[];
  social_political_significance: string;
  cultural_significance: string;
  historical_keywords: string[];
  research_references: string[];
  limitations: string[];
  verification_status: VerificationStatus;
  is_demo_mode?: boolean;
}

export interface SavedInscription {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  thumbnailUrl?: string;
  detectedScript: string;
  scriptConfidence: number;
  possibleScripts: string[];
  detectedLanguage: string;
  transcription: string;
  editedTranscription?: string;
  transliteration: string;
  translation: TranslationBundle;
  uncertainCharacters: string[];
  historicalContext: string;
  possiblePeriod: string;
  possibleRegion: string;
  culturalSignificance: string;
  limitations: string[];
  verificationStatus: VerificationStatus;
  userNotes?: string;
  expertNotes?: string;
  expertReferences?: string[];
  verifiedByUid?: string;
  verifiedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  preferredLanguage: SupportedLanguageCode;
  totalAnalyzed: number;
  createdAt: string;
  updatedAt: string;
}

export interface HeritageSample {
  id: string;
  title: string;
  imageUrl?: string;
  script: ScriptCategory;
  language: string;
  period: string;
  region: string;
  material: string;
  description: string;
  historicalImportance: string;
  sampleTranscription: string;
  sampleTransliteration: string;
  sampleTranslation: string;
  citationNote: string;
  isEducationalExample: boolean;
}

export interface FeedbackEntry {
  id: string;
  ownerId: string;
  inscriptionId?: string;
  category: 'script' | 'transcription' | 'translation' | 'history' | 'general';
  rating: number;
  comment: string;
  createdAt: string;
}

export const SUPPORTED_SCRIPTS: ScriptCategory[] = [
  'Brahmi',
  'Tamil-Brahmi',
  'Grantha',
  'Devanagari',
  'Telugu-Kannada',
  'Ancient Telugu',
  'Ancient Kannada',
  'Vatteluttu',
  'Unknown / Uncertain Script',
];

export const LANGUAGE_LABELS: Record<SupportedLanguageCode, { label: string; native: string }> = {
  en: { label: 'English', native: 'English' },
  te: { label: 'Telugu', native: 'తెలుగు' },
  hi: { label: 'Hindi', native: 'हिन्दी' },
  ta: { label: 'Tamil', native: 'தமிழ்' },
  kn: { label: 'Kannada', native: 'ಕನ್ನಡ' },
  ml: { label: 'Malayalam', native: 'മലയാളം' },
};
