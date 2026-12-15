import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from './server/auth.ts';
import {
  parseAndValidateImageInput,
  preprocessInscriptionImage,
} from './server/preprocess.ts';
import {
  analyzeInscriptionWithGemini,
  buildClearlyLabelledDemoAnalysis,
  detectScriptWithGemini,
  GeminiUpstreamBusyError,
  historicalContextWithGemini,
  transcribeWithGemini,
  translateWithGemini,
} from './server/gemini.ts';
import {
  deleteInscriptionRest,
  listUserInscriptionsRest,
  saveInscriptionRest,
} from './server/firestoreRest.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', true);
app.use(express.json({ limit: '15mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  const hasGeminiKey =
    Boolean(process.env.GEMINI_API_KEY) && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY';
  res.json({
    ok: true,
    geminiConfigured: hasGeminiKey,
  });
});

// 1. Image preprocessing endpoint (OpenCV-inspired sharp pipeline)
app.post('/api/preprocess-image', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { image, options } = req.body as { image?: string; options?: Record<string, unknown> };
    if (!image || typeof image !== 'string') {
      res.status(400).json({ error: 'A valid base64 image string is required.' });
      return;
    }

    const result = await preprocessInscriptionImage(image, options);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to preprocess image.';
    res.status(400).json({ error: message });
  }
});

function handleGeminiError(res: express.Response, routeName: string, err: unknown) {
  const message = err instanceof Error ? err.message : `${routeName} failed.`;
  if (message === 'GEMINI_API_KEY_UNAVAILABLE') {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured in server secrets.',
      code: 'GEMINI_API_KEY_UNAVAILABLE',
      demoAvailable: true,
    });
    return;
  }
  if (err instanceof GeminiUpstreamBusyError) {
    console.warn(`Gemini ${routeName} transient busy:`, message);
    res.status(503).json({
      error: message,
      code: 'GEMINI_UPSTREAM_BUSY',
      demoAvailable: true,
    });
    return;
  }
  console.warn(`Gemini ${routeName} warning:`, message);
  res.status(502).json({ error: message });
}

// 2. Full end-to-end inscription analysis workflow
app.post('/api/analyze-inscription', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { image, scriptHint, demoMode } = req.body as {
      image?: string;
      scriptHint?: string;
      demoMode?: boolean;
    };

    if (demoMode === true) {
      res.json(buildClearlyLabelledDemoAnalysis(scriptHint));
      return;
    }

    if (!image || typeof image !== 'string') {
      res.status(400).json({ error: 'An inscription image is required for analysis.' });
      return;
    }

    const decoded = parseAndValidateImageInput(image);
    const analysis = await analyzeInscriptionWithGemini(
      decoded.base64Data,
      decoded.mimeType,
      scriptHint,
    );
    res.json(analysis);
  } catch (err) {
    handleGeminiError(res, '/api/analyze-inscription', err);
  }
});

// 3. Preliminary script detection endpoint
app.post('/api/detect-script', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { image } = req.body as { image?: string };
    if (!image || typeof image !== 'string') {
      res.status(400).json({ error: 'Image is required.' });
      return;
    }
    const decoded = parseAndValidateImageInput(image);
    const result = await detectScriptWithGemini(decoded.base64Data, decoded.mimeType);
    res.json(result);
  } catch (err) {
    handleGeminiError(res, '/api/detect-script', err);
  }
});

// 4. OCR / character transcription endpoint
app.post('/api/transcribe', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { image, scriptHint } = req.body as { image?: string; scriptHint?: string };
    if (!image || typeof image !== 'string') {
      res.status(400).json({ error: 'Image is required.' });
      return;
    }
    const decoded = parseAndValidateImageInput(image);
    const result = await transcribeWithGemini(decoded.base64Data, decoded.mimeType, scriptHint);
    res.json(result);
  } catch (err) {
    handleGeminiError(res, '/api/transcribe', err);
  }
});

// 5. Multilingual translation endpoint
app.post('/api/translate', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { transcription, transliteration, detectedLanguage } = req.body as {
      transcription?: string;
      transliteration?: string;
      detectedLanguage?: string;
    };
    if (!transcription || typeof transcription !== 'string' || transcription.trim().length === 0) {
      res.status(400).json({ error: 'Transcription text is required for translation.' });
      return;
    }
    const result = await translateWithGemini(
      transcription.slice(0, 8000),
      String(transliteration || '').slice(0, 8000),
      detectedLanguage,
    );
    res.json(result);
  } catch (err) {
    handleGeminiError(res, '/api/translate', err);
  }
});

// 6. Historical interpretation endpoint
app.post('/api/historical-context', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { transcription, detectedScript, detectedLanguage } = req.body as {
      transcription?: string;
      detectedScript?: string;
      detectedLanguage?: string;
    };
    if (!transcription || typeof transcription !== 'string') {
      res.status(400).json({ error: 'Transcription is required for historical interpretation.' });
      return;
    }
    const result = await historicalContextWithGemini(
      transcription.slice(0, 8000),
      String(detectedScript || 'Unknown / Uncertain Script'),
      detectedLanguage,
    );
    res.json(result);
  } catch (err) {
    handleGeminiError(res, '/api/historical-context', err);
  }
});

// 7-11. Authenticated Firestore-backed endpoints
app.get('/api/analysis-history', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const items = await listUserInscriptionsRest(req.user!.token, req.user!.uid);
    res.json({ items });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load analysis history.';
    res.status(502).json({ error: message });
  }
});

app.get('/api/inscriptions', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const items = await listUserInscriptionsRest(req.user!.token, req.user!.uid);
    res.json({ items });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load inscriptions.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/save-inscription', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (!body || typeof body.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(body.id)) {
      res.status(400).json({ error: 'Invalid inscription id.' });
      return;
    }
    await saveInscriptionRest(req.user!.token, {
      ...(body as unknown as Parameters<typeof saveInscriptionRest>[1]),
      ownerId: req.user!.uid,
      verificationStatus: 'AI Generated',
    });
    res.json({ ok: true, id: body.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save inscription.';
    res.status(502).json({ error: message });
  }
});

app.put('/api/update-inscription', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (!body || typeof body.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(body.id)) {
      res.status(400).json({ error: 'Invalid inscription id.' });
      return;
    }
    await saveInscriptionRest(req.user!.token, {
      ...(body as unknown as Parameters<typeof saveInscriptionRest>[1]),
      ownerId: req.user!.uid,
    });
    res.json({ ok: true, id: body.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update inscription.';
    res.status(502).json({ error: message });
  }
});

app.delete('/api/delete-inscription', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const id = typeof req.query.id === 'string' ? req.query.id : String(req.body?.id || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Valid inscription id is required.' });
      return;
    }
    await deleteInscriptionRest(req.user!.token, id);
    res.json({ ok: true, id });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete inscription.';
    res.status(502).json({ error: message });
  }
});

// Mount Vite dev middleware or serve static production dist
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Heritage AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
