import sharp from 'sharp';
import type { PreprocessOptions, PreprocessResult } from '../src/types/heritage.ts';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface DecodedImageInput {
  buffer: Buffer;
  mimeType: string;
  base64Data: string;
}

export function parseAndValidateImageInput(dataUrlOrBase64: string, explicitMimeType?: string): DecodedImageInput {
  if (!dataUrlOrBase64 || typeof dataUrlOrBase64 !== 'string') {
    throw new Error('Image payload is missing.');
  }

  let mimeType = explicitMimeType?.toLowerCase() || 'image/jpeg';
  let base64Data = dataUrlOrBase64.trim();

  const dataUrlMatch = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s.exec(base64Data);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].toLowerCase();
    base64Data = dataUrlMatch[2];
  }

  if (mimeType === 'image/jpg') {
    mimeType = 'image/jpeg';
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error('Unsupported image format. Please upload JPG, JPEG, PNG, or WebP.');
  }

  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length === 0) {
    throw new Error('Uploaded image file is empty.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds the 10 MB maximum file size limit.');
  }

  return { buffer, mimeType, base64Data };
}

export async function preprocessInscriptionImage(
  imageInput: string,
  options: Partial<PreprocessOptions> = {},
): Promise<PreprocessResult> {
  const start = Date.now();
  const { buffer } = parseAndValidateImageInput(imageInput);

  const opts: PreprocessOptions = {
    grayscale: options.grayscale ?? true,
    denoise: options.denoise ?? true,
    contrastBoost: Math.min(2.4, Math.max(1.0, Number(options.contrastBoost ?? 1.35))),
    adaptiveThreshold: options.adaptiveThreshold ?? false,
    sharpen: options.sharpen ?? true,
    autoCrop: options.autoCrop ?? false,
    deskewAngle: Math.min(15, Math.max(-15, Number(options.deskewAngle ?? 0))),
  };

  const pipelineSteps: string[] = [];
  let pipeline = sharp(buffer).rotate(); // Respect EXIF orientation first

  if (opts.deskewAngle !== 0) {
    pipeline = pipeline.rotate(opts.deskewAngle, {
      background: { r: 245, g: 240, b: 232, alpha: 1 },
    });
    pipelineSteps.push(`Deskew (${opts.deskewAngle > 0 ? '+' : ''}${opts.deskewAngle}°)`);
  }

  if (opts.autoCrop) {
    pipeline = pipeline.trim({ threshold: 18 });
    pipelineSteps.push('Edge Crop');
  }

  pipeline = pipeline.resize({
    width: 1024,
    height: 1024,
    fit: 'inside',
    withoutEnlargement: true,
  });
  pipelineSteps.push('Normalize Resolution');

  if (opts.grayscale) {
    pipeline = pipeline.grayscale();
    pipelineSteps.push('Grayscale Conversion');
  }

  if (opts.denoise) {
    pipeline = pipeline.median(3);
    pipelineSteps.push('Median Noise Filter');
  }

  if (opts.contrastBoost > 1.02) {
    pipeline = pipeline.clahe({
      width: 32,
      height: 32,
      maxSlope: Math.round(opts.contrastBoost * 2.5),
    });
    pipeline = pipeline.normalise();
    pipelineSteps.push(`Local Contrast (${opts.contrastBoost.toFixed(2)}x)`);
  }

  if (opts.sharpen) {
    pipeline = pipeline.sharpen({
      sigma: 1.2,
      m1: 1.2,
      m2: 2.0,
    });
    pipelineSteps.push('Unsharp Mask Sharpening');
  }

  if (opts.adaptiveThreshold) {
    pipeline = pipeline.threshold(132);
    pipelineSteps.push('Adaptive Binarization');
  }

  const outputBuffer = await pipeline.jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  const metadata = await sharp(outputBuffer).metadata();

  return {
    processedDataUrl: `data:image/jpeg;base64,${outputBuffer.toString('base64')}`,
    width: metadata.width ?? 0,
    height: metadata.height ?? 0,
    pipelineSteps,
    processingTimeMs: Date.now() - start,
  };
}
