import { auth } from '../firebase';
import type {
  InscriptionAnalysisResult,
  PreprocessOptions,
  PreprocessResult,
} from '../types/heritage';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const token = await currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // proceed without token if unavailable
    }
  }
  return headers;
}

export async function checkBackendHealth(): Promise<{ ok: boolean; geminiConfigured: boolean }> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return { ok: false, geminiConfigured: false };
  }
  return (await res.json()) as { ok: boolean; geminiConfigured: boolean };
}

export async function preprocessImageApi(
  image: string,
  options: Partial<PreprocessOptions>,
): Promise<PreprocessResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/preprocess-image', {
    method: 'POST',
    headers,
    body: JSON.stringify({ image, options }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Image preprocessing failed.');
  }
  return data as PreprocessResult;
}

export class GeminiUnavailableError extends Error {
  demoAvailable: boolean;
  code: string;
  constructor(message: string, demoAvailable = true, code = 'GEMINI_API_KEY_UNAVAILABLE') {
    super(message);
    this.name = 'GeminiUnavailableError';
    this.demoAvailable = demoAvailable;
    this.code = code;
  }
}

export async function analyzeInscriptionApi(
  image: string,
  scriptHint?: string,
  demoMode = false,
): Promise<InscriptionAnalysisResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/analyze-inscription', {
    method: 'POST',
    headers,
    body: JSON.stringify({ image, scriptHint, demoMode }),
  });

  const data = await res.json();
  if (!res.ok) {
    if (
      res.status === 503 &&
      (data.code === 'GEMINI_API_KEY_UNAVAILABLE' || data.code === 'GEMINI_UPSTREAM_BUSY')
    ) {
      throw new GeminiUnavailableError(
        data.error || 'Gemini service temporarily unavailable',
        Boolean(data.demoAvailable ?? true),
        data.code,
      );
    }
    throw new Error(data.error || 'Inscription analysis failed.');
  }
  return data as InscriptionAnalysisResult;
}

export async function retranslateInscriptionApi(
  transcription: string,
  transliteration: string,
  detectedLanguage?: string,
) {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers,
    body: JSON.stringify({ transcription, transliteration, detectedLanguage }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Translation request failed.');
  }
  return data;
}

export async function generateHistoricalContextApi(
  transcription: string,
  detectedScript: string,
  detectedLanguage?: string,
) {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/historical-context', {
    method: 'POST',
    headers,
    body: JSON.stringify({ transcription, detectedScript, detectedLanguage }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Historical context generation failed.');
  }
  return data;
}
