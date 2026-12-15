import { GoogleGenAI } from '@google/genai';
import type {
  InscriptionAnalysisResult,
  TranslationBundle,
} from '../src/types/heritage.ts';

const HERITAGE_SYSTEM_INSTRUCTION = `You are Heritage AI, an AI assistant specializing in ancient inscriptions, epigraphy, historical scripts, transliteration, and translation.

Analyze uploaded inscription images carefully.

Identify the possible writing system, recognize visible characters, and transcribe the inscription without inventing missing text.

Preserve the distinction between directly visible characters and inferred characters.

If the inscription is damaged or unclear, explicitly indicate uncertainty.

Provide transliteration and translations only when sufficient evidence exists.

Provide historical interpretation cautiously. Never fabricate historical facts.

Distinguish verified information, probable interpretations, and unknown information.

Your objective is to assist researchers and preserve cultural heritage responsibly.`;

const PRIMARY_GEMINI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

let hydrogenDailyLimitUntil = 0;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_UNAVAILABLE');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: 35000,
    },
  });
}

export function extractGeminiErrorMessage(err: unknown): string {
  if (!err || typeof err !== 'object') {
    return String(err || 'Unknown Gemini API error');
  }
  const e = err as Record<string, unknown>;
  const nestedError =
    (e.error as Record<string, unknown> | undefined)?.error as Record<string, unknown> | undefined;
  const causeData =
    ((e.cause as Record<string, unknown> | undefined)?.['data$'] as Record<string, unknown> | undefined)
      ?.error as Record<string, unknown> | undefined;

  const msg =
    nestedError?.message ||
    causeData?.message ||
    (e.error as Record<string, unknown> | undefined)?.message ||
    e.message;

  return typeof msg === 'string' && msg.trim() ? msg.trim() : 'Upstream Gemini service error.';
}

function getErrorStatus(err: unknown): number {
  if (!err || typeof err !== 'object') return 0;
  const e = err as Record<string, unknown>;
  return Number(
    e.status ?? e.statusCode ?? (e.cause as Record<string, unknown> | undefined)?.statusCode ?? 0,
  );
}

function isTransientUpstreamError(err: unknown): boolean {
  const status = getErrorStatus(err);
  const msg = extractGeminiErrorMessage(err).toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    status === 502 ||
    status === 504 ||
    msg.includes('high demand') ||
    msg.includes('service_unavailable') ||
    msg.includes('rate limit') ||
    msg.includes('timeout') ||
    msg.includes('timed out')
  );
}

function parseJsonResponse(rawText?: string): unknown {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('Gemini returned an empty response.');
  }
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

export class GeminiUpstreamBusyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeminiUpstreamBusyError';
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function createResilientInteraction(params: {
  input: Parameters<GoogleGenAI['interactions']['create']>[0]['input'];
  system_instruction: string;
}) {
  const ai = getGeminiClient();

  // Try primary model once if not currently in daily rate-limit cooldown
  if (Date.now() > hydrogenDailyLimitUntil) {
    try {
      return await ai.interactions.create(
        {
          model: PRIMARY_GEMINI_MODEL,
          system_instruction: params.system_instruction,
          input: params.input,
          generation_config: { thinking_level: 'low' },
          response_format: { type: 'text', mime_type: 'application/json' },
          store: false,
        },
        { maxRetries: 0, timeout: 18000 },
      );
    } catch (primaryErr) {
      const status = getErrorStatus(primaryErr);
      const msg = extractGeminiErrorMessage(primaryErr).toLowerCase();
      if (status === 429 || msg.includes('requests per day')) {
        // Skip hydrogen for 15 minutes when free-tier daily cap is reached
        hydrogenDailyLimitUntil = Date.now() + 15 * 60 * 1000;
      } else if (!isTransientUpstreamError(primaryErr)) {
        throw new Error(extractGeminiErrorMessage(primaryErr));
      }
    }
  }

  // Fallback to gemini-3.5-flash-lite with resilient backoff retries for transient 503 spikes
  const backoffs = [700, 1400, 2400, 3500];
  let lastErr: unknown;

  for (let attempt = 0; attempt <= backoffs.length; attempt++) {
    try {
      return await ai.interactions.create(
        {
          model: FALLBACK_GEMINI_MODEL,
          system_instruction: params.system_instruction,
          input: params.input,
          response_format: { type: 'text', mime_type: 'application/json' },
          store: false,
        },
        { maxRetries: 0, timeout: 30000 },
      );
    } catch (err) {
      lastErr = err;
      if (!isTransientUpstreamError(err) || attempt === backoffs.length) {
        break;
      }
      await sleep(backoffs[attempt]);
    }
  }

  const finalMsg = extractGeminiErrorMessage(lastErr);
  if (isTransientUpstreamError(lastErr)) {
    throw new GeminiUpstreamBusyError(finalMsg);
  }
  throw new Error(finalMsg);
}

function asCleanString(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  const s = String(val).trim();
  if (!s || s === 'null' || s === 'undefined') return fallback;
  return s;
}

function clampConfidence(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  // Handle normalized 0..1 scores cleanly (e.g. 0.84 -> 84)
  const scaled = num > 0 && num <= 1 ? num * 100 : num;
  return Math.max(0, Math.min(100, Math.round(scaled)));
}

function asStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  return val
    .map((item) => asCleanString(item))
    .filter((item) => item.length > 0);
}

function normalizeTranslationBundle(raw: unknown): TranslationBundle {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    english: asCleanString(obj.english, 'Insufficient readable text for reliable English translation.'),
    telugu: asCleanString(obj.telugu),
    hindi: asCleanString(obj.hindi),
    tamil: asCleanString(obj.tamil),
    kannada: asCleanString(obj.kannada),
    malayalam: asCleanString(obj.malayalam),
  };
}

export function validateAndNormalizeAnalysis(raw: unknown): InscriptionAnalysisResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid AI response format: expected JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  const translation = normalizeTranslationBundle(obj.translation);

  const lineByLine = Array.isArray(obj.line_by_line)
    ? obj.line_by_line.map((line, index) => {
        const l = (line && typeof line === 'object' ? line : {}) as Record<string, unknown>;
        return {
          lineNumber: Number(l.lineNumber) || index + 1,
          text: asCleanString(l.text),
          transliteration: asCleanString(l.transliteration),
          confidence: clampConfidence(l.confidence),
          hasDamageOrUncertainty: Boolean(l.hasDamageOrUncertainty),
          notes: asCleanString(l.notes) || undefined,
        };
      })
    : [];

  const wordByWord = Array.isArray(obj.word_by_word)
    ? obj.word_by_word
        .map((w) => {
          const item = (w && typeof w === 'object' ? w : {}) as Record<string, unknown>;
          return {
            term: asCleanString(item.term),
            transliteration: asCleanString(item.transliteration),
            meaning: asCleanString(item.meaning),
            historicalNote: asCleanString(item.historicalNote) || undefined,
          };
        })
        .filter((w) => w.term.length > 0)
    : [];

  return {
    detected_script: asCleanString(obj.detected_script, 'Unknown / Uncertain Script'),
    script_confidence: clampConfidence(obj.script_confidence),
    possible_scripts: asStringArray(obj.possible_scripts),
    script_explanation: asCleanString(
      obj.script_explanation,
      'Preliminary visual script assessment based on stroke geometry. Requires paleographic verification.',
    ),
    detected_language: asCleanString(obj.detected_language, 'Uncertain'),
    transcription: asCleanString(obj.transcription),
    line_by_line: lineByLine,
    ocr_confidence: clampConfidence(obj.ocr_confidence),
    ocr_methodology_note: asCleanString(
      obj.ocr_methodology_note,
      'Preliminary AI-assisted visual transcription. Not produced by a custom-trained epigraphic OCR model.',
    ),
    transliteration: asCleanString(obj.transliteration),
    translation,
    word_by_word: wordByWord,
    important_terms: asStringArray(obj.important_terms),
    translation_notes: asCleanString(obj.translation_notes),
    alternative_interpretations: asStringArray(obj.alternative_interpretations),
    uncertain_characters: asStringArray(obj.uncertain_characters),
    damaged_regions: asStringArray(obj.damaged_regions),
    historical_context: asCleanString(
      obj.historical_context,
      'Historical context cannot be verified solely from this photograph.',
    ),
    possible_period: asCleanString(obj.possible_period, 'Unknown / Requires Paleographic Dating'),
    possible_region: asCleanString(obj.possible_region, 'Unknown / Requires Provenance Record'),
    possible_personalities: asStringArray(obj.possible_personalities),
    religious_cultural_references: asStringArray(obj.religious_cultural_references),
    social_political_significance: asCleanString(obj.social_political_significance),
    cultural_significance: asCleanString(obj.cultural_significance),
    historical_keywords: asStringArray(obj.historical_keywords),
    research_references: asStringArray(obj.research_references),
    limitations: asStringArray(obj.limitations, [
      'Preliminary AI vision analysis requires verification by an epigraphist.',
    ]),
    verification_status: 'AI Generated',
    is_demo_mode: false,
  };
}

export async function analyzeInscriptionWithGemini(
  base64Data: string,
  mimeType: string,
  scriptHint?: string,
): Promise<InscriptionAnalysisResult> {
  const prompt = `Examine this ancient inscription photograph carefully and return ONLY valid JSON matching the structure below.
${scriptHint ? `Researcher candidate script hint: "${scriptHint}". Verify independently from visible stroke shapes.` : ''}

Rules:
1. Classify detected_script among: "Brahmi", "Tamil-Brahmi", "Grantha", "Devanagari", "Telugu-Kannada", "Ancient Telugu", "Ancient Kannada", "Vatteluttu", or "Unknown / Uncertain Script". Clearly note this is preliminary AI classification, not scientifically validated proof.
2. Transcribe ONLY directly visible characters line by line. Use "[?]" for uncertain glyphs and "[...]" for damaged/unreadable sections. NEVER invent missing characters. If characters are illegible or stylized/non-standard, explicitly say so rather than guessing.
3. Set script_confidence and ocr_confidence as integers 0-100.
4. State explicitly in ocr_methodology_note that this is preliminary AI-assisted transcription rather than a custom-trained OCR model.
5. Provide transliteration and translations in English, Telugu, Hindi, Tamil, Kannada, and Malayalam when sufficient evidence exists (otherwise state why evidence is insufficient).
6. Provide cautious historical context separating visible evidence from hypotheses and unknown facts. Never fabricate dates, kings, or sites.

Required JSON schema shape:
{
  "detected_script": "string",
  "script_confidence": 0,
  "possible_scripts": ["string"],
  "script_explanation": "string",
  "detected_language": "string",
  "transcription": "string",
  "line_by_line": [{ "lineNumber": 1, "text": "string", "transliteration": "string", "confidence": 0, "hasDamageOrUncertainty": false, "notes": "string" }],
  "ocr_confidence": 0,
  "ocr_methodology_note": "string",
  "transliteration": "string",
  "translation": { "english": "string", "telugu": "string", "hindi": "string", "tamil": "string", "kannada": "string", "malayalam": "string" },
  "word_by_word": [{ "term": "string", "transliteration": "string", "meaning": "string", "historicalNote": "string" }],
  "important_terms": ["string"],
  "translation_notes": "string",
  "alternative_interpretations": ["string"],
  "uncertain_characters": ["string"],
  "damaged_regions": ["string"],
  "historical_context": "string",
  "possible_period": "string",
  "possible_region": "string",
  "possible_personalities": ["string"],
  "religious_cultural_references": ["string"],
  "social_political_significance": "string",
  "cultural_significance": "string",
  "historical_keywords": ["string"],
  "research_references": ["string"],
  "limitations": ["string"]
}`;

  const interaction = await createResilientInteraction({
    system_instruction: HERITAGE_SYSTEM_INSTRUCTION,
    input: [
      {
        type: 'image',
        mime_type: mimeType as 'image/jpeg' | 'image/png' | 'image/webp',
        data: base64Data,
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
  });

  const parsed = parseJsonResponse(interaction.output_text);
  return validateAndNormalizeAnalysis(parsed);
}

export async function detectScriptWithGemini(base64Data: string, mimeType: string) {
  const interaction = await createResilientInteraction({
    system_instruction: HERITAGE_SYSTEM_INSTRUCTION,
    input: [
      {
        type: 'image',
        mime_type: mimeType as 'image/jpeg' | 'image/png' | 'image/webp',
        data: base64Data,
      },
      {
        type: 'text',
        text: 'Perform a preliminary script classification among: Brahmi, Tamil-Brahmi, Grantha, Devanagari, Telugu-Kannada, Ancient Telugu, Ancient Kannada, Vatteluttu, or Unknown / Uncertain Script. Return JSON: { "detected_script": string, "script_confidence": number, "possible_scripts": string[], "script_explanation": string, "disclaimer": string }.',
      },
    ],
  });

  return parseJsonResponse(interaction.output_text);
}

export async function transcribeWithGemini(base64Data: string, mimeType: string, scriptHint?: string) {
  const interaction = await createResilientInteraction({
    system_instruction: HERITAGE_SYSTEM_INSTRUCTION,
    input: [
      {
        type: 'image',
        mime_type: mimeType as 'image/jpeg' | 'image/png' | 'image/webp',
        data: base64Data,
      },
      {
        type: 'text',
        text: `Extract visible characters line by line${scriptHint ? ` (candidate script: ${scriptHint})` : ''}. Mark uncertain characters with [?] and damaged segments with [...]. Never fabricate unreadable text. Return JSON: { "transcription": string, "line_by_line": [{ "lineNumber": 1, "text": string, "transliteration": string, "confidence": number, "hasDamageOrUncertainty": boolean, "notes": string }], "uncertain_characters": string[], "damaged_regions": string[], "ocr_confidence": number, "ocr_methodology_note": string }.`,
      },
    ],
  });

  return parseJsonResponse(interaction.output_text);
}

export async function translateWithGemini(
  transcription: string,
  transliteration: string,
  detectedLanguage?: string,
) {
  const interaction = await createResilientInteraction({
    system_instruction: HERITAGE_SYSTEM_INSTRUCTION,
    input: `Translate and gloss the following epigraphic transcription cautiously into English, Telugu, Hindi, Tamil, Kannada, and Malayalam. Keep transcription, transliteration, and translations distinct. If parts are marked [?] or [...], note uncertainty rather than guessing.

Detected Language: ${detectedLanguage || 'Ancient Indian / Prakrit / Sanskrit / Dravidian'}
Transcription: ${transcription}
Transliteration: ${transliteration}

Return ONLY valid JSON matching:
{
  "transliteration": "string",
  "translation": {
    "english": "string",
    "telugu": "string",
    "hindi": "string",
    "tamil": "string",
    "kannada": "string",
    "malayalam": "string"
  },
  "word_by_word": [{ "term": "string", "transliteration": "string", "meaning": "string", "historicalNote": "string" }],
  "important_terms": ["string"],
  "translation_notes": "string",
  "alternative_interpretations": ["string"]
}`,
  });

  const raw = parseJsonResponse(interaction.output_text) as Record<string, unknown>;
  return {
    transliteration: asCleanString(raw.transliteration, transliteration),
    translation: normalizeTranslationBundle(raw.translation),
    word_by_word: Array.isArray(raw.word_by_word)
      ? raw.word_by_word.map((w) => {
          const item = (w && typeof w === 'object' ? w : {}) as Record<string, unknown>;
          return {
            term: asCleanString(item.term),
            transliteration: asCleanString(item.transliteration),
            meaning: asCleanString(item.meaning),
            historicalNote: asCleanString(item.historicalNote) || undefined,
          };
        })
      : [],
    important_terms: asStringArray(raw.important_terms),
    translation_notes: asCleanString(raw.translation_notes),
    alternative_interpretations: asStringArray(raw.alternative_interpretations),
  };
}

export async function historicalContextWithGemini(
  transcription: string,
  detectedScript: string,
  detectedLanguage?: string,
) {
  const interaction = await createResilientInteraction({
    system_instruction: HERITAGE_SYSTEM_INSTRUCTION,
    input: `Provide a cautious historical interpretation for this inscription. Clearly separate verifiable paleographic features from probable hypotheses and unknown facts. Never invent dates, kings, or sites.

Script: ${detectedScript}
Language: ${detectedLanguage || 'Uncertain'}
Transcription: ${transcription}

Return ONLY valid JSON matching:
{
  "historical_context": "string",
  "possible_period": "string",
  "possible_region": "string",
  "possible_personalities": ["string"],
  "religious_cultural_references": ["string"],
  "social_political_significance": "string",
  "cultural_significance": "string",
  "historical_keywords": ["string"],
  "research_references": ["string"],
  "limitations": ["string"]
}`,
  });

  const raw = parseJsonResponse(interaction.output_text) as Record<string, unknown>;
  return {
    historical_context: asCleanString(raw.historical_context),
    possible_period: asCleanString(raw.possible_period, 'Unknown / Requires Paleographic Dating'),
    possible_region: asCleanString(raw.possible_region, 'Unknown / Requires Provenance Record'),
    possible_personalities: asStringArray(raw.possible_personalities),
    religious_cultural_references: asStringArray(raw.religious_cultural_references),
    social_political_significance: asCleanString(raw.social_political_significance),
    cultural_significance: asCleanString(raw.cultural_significance),
    historical_keywords: asStringArray(raw.historical_keywords),
    research_references: asStringArray(raw.research_references),
    limitations: asStringArray(raw.limitations),
  };
}

export function buildClearlyLabelledDemoAnalysis(scriptHint?: string): InscriptionAnalysisResult {
  const script = scriptHint || 'Brahmi';
  return {
    detected_script: script,
    script_confidence: 78,
    possible_scripts: [script, 'Tamil-Brahmi', 'Unknown / Uncertain Script'],
    script_explanation:
      'DEMO MODE: Illustrative preliminary classification shown because live Gemini models are unavailable or unconfigured. In live mode, stroke terminals and vowel diacritics are evaluated directly from your uploaded image.',
    detected_language: 'Prakrit (Illustrative Demo)',
    transcription: '𑀤𑁂𑀯𑀸𑀦𑀁𑀧𑀺𑀬𑁂𑀦 𑀧𑀺𑀬𑀤𑀲𑀺𑀦 [?]\n𑀥𑀁𑀫𑀮𑀺𑀧𑀺 𑀮𑁂𑀔𑀸𑀧𑀺𑀢𑀸 [...]',
    line_by_line: [
      {
        lineNumber: 1,
        text: '𑀤𑁂𑀯𑀸𑀦𑀁𑀧𑀺𑀬𑁂𑀦 𑀧𑀺𑀬𑀤𑀲𑀺𑀦 [?]',
        transliteration: 'devānaṁpiyena piyadasina [?]',
        confidence: 82,
        hasDamageOrUncertainty: true,
        notes: 'Trailing glyph shows surface abrasion in demo specimen.',
      },
      {
        lineNumber: 2,
        text: '𑀥𑀁𑀫𑀮𑀺𑀧𑀺 𑀮𑁂𑀔𑀸𑀧𑀺𑀢𑀸 [...]',
        transliteration: 'dhaṁmalipi lekhāpitā [...]',
        confidence: 74,
        hasDamageOrUncertainty: true,
        notes: 'Right edge weathered; missing characters left unmarked.',
      },
    ],
    ocr_confidence: 76,
    ocr_methodology_note:
      'DEMO MODE — Illustrative preliminary AI-assisted transcription. Not generated by a custom-trained paleographic OCR model or verified against live Gemini Vision.',
    transliteration: 'devānaṁpiyena piyadasina [?]\ndhaṁmalipi lekhāpitā [...]',
    translation: {
      english:
        '[Demo Specimen] By the Beloved of the Gods, Piyadasi [?], this Dhamma inscription was caused to be engraved [...].',
      telugu:
        '[డెమో నమూనా] దేవానాంపియుడైన పియదసి [?] చేత ఈ ధమ్మలిపి చెక్కించబడింది [...].',
      hindi:
        '[डेमो नमूना] देवानांप्रिय पियदसि [?] द्वारा यह धम्मलिपि उत्कीर्ण करवाई गई [...].',
      tamil:
        '[டெமோ மாதிரி] தேவனாம்பிரிய பியதசி [?] அவர்களால் இந்த தம்மலிபி பொறிக்கப்பட்டது [...].',
      kannada:
        '[ಡೆಮೊ ಮಾದರಿ] ದೇವಾನಾಂಪ್ರಿಯ ಪಿಯದಸಿ [?] ಅವರಿಂದ ಈ ಧಮ್ಮಲಿಪಿಯನ್ನು ಕೆತ್ತಿಸಲಾಯಿತು [...].',
      malayalam:
        '[ഡെമോ മാതൃക] ദേവാനാംപ്രിയ പിയദസി [?] ഈ ധമ്മലിപി കൊത്തിവയ്പ്പിച്ചു [...].',
    },
    word_by_word: [
      {
        term: '𑀤𑁂𑀯𑀸𑀦𑀁𑀧𑀺𑀬𑁂𑀦',
        transliteration: 'devānaṁpiyena',
        meaning: 'by the Beloved of the Gods (instrumental singular)',
        historicalNote: 'Standard royal epithet used in Mauryan edicts.',
      },
      {
        term: '𑀧𑀺𑀬𑀤𑀲𑀺𑀦',
        transliteration: 'piyadasina',
        meaning: 'by Piyadasi (He who looks with affection)',
        historicalNote: 'Attributed in epigraphic scholarship to Emperor Ashoka.',
      },
      {
        term: '𑀥𑀁𑀫𑀮𑀺𑀧𑀺',
        transliteration: 'dhaṁmalipi',
        meaning: 'inscription / rescript of Dhamma (moral law)',
      },
    ],
    important_terms: ['Devānāṁpiya', 'Piyadasi', 'Dhaṁmalipi'],
    translation_notes:
      'Demo sample derived from standard Ashokan Prakrit epigraphic formulae (Corpus Inscriptionum Indicarum Vol. I).',
    alternative_interpretations: [
      'Terminal damaged glyphs may indicate a regnal year or provincial addressee.',
    ],
    uncertain_characters: ['[?] (trailing line 1)', '[...] (lacuna line 2)'],
    damaged_regions: ['Right margin erosion on line 2 (demo simulation)'],
    historical_context:
      'DEMO MODE: Illustrative example modeled after 3rd-century BCE Mauryan rock and pillar edicts. Verified dates and site provenance depend on archaeological context not present in a standalone image.',
    possible_period: 'c. 3rd Century BCE (Illustrative Mauryan Example)',
    possible_region: 'Indian Subcontinent (Provenance unspecified in demo)',
    possible_personalities: ['Piyadasi (commonly identified with Ashoka Maurya)'],
    religious_cultural_references: ['Dhamma / Moral Governance', 'Public Stone Epigraphy'],
    social_political_significance:
      'Demonstrates public proclamation of imperial ethics in local Prakrit vernaculars.',
    cultural_significance:
      'Early Brahmi edicts mark a foundational milestone in South Asian documentary epigraphy.',
    historical_keywords: ['Brahmi', 'Prakrit', 'Mauryan Epigraphy', 'Dhamma'],
    research_references: [
      'Hultzsch, E. (1925). Corpus Inscriptionum Indicarum, Vol. I: Inscriptions of Asoka.',
      'Salomon, R. (1998). Indian Epigraphy. Oxford University Press.',
    ],
    limitations: [
      'Displayed in Demo Mode.',
      'Requires site provenance and specialist epigraphist verification.',
    ],
    verification_status: 'AI Generated',
    is_demo_mode: true,
  };
}
