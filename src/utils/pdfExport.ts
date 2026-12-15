import { jsPDF } from 'jspdf';
import type { InscriptionAnalysisResult, SavedInscription } from '../types/heritage';

export function exportAnalysisToPdf(
  title: string,
  analysis: InscriptionAnalysisResult | SavedInscription,
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed: number) => {
    if (y + needed > doc.internal.pageSize.getHeight() - 56) {
      doc.addPage();
      y = 56;
    }
  };

  const addHeading = (text: string) => {
    ensureSpace(32);
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(84, 44, 50); // Maroon #542C32
    doc.text(text, margin, y);
    y += 18;
    doc.setDrawColor(196, 154, 82); // Gold #C49A52
    doc.setLineWidth(0.75);
    doc.line(margin, y - 12, pageWidth - margin, y - 12);
  };

  const addParagraph = (label: string, body: string) => {
    if (!body) return;
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(40, 37, 33);
    if (label) {
      doc.text(label, margin, y);
      y += 14;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(body, maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 14;
    }
    y += 6;
  };

  // Header
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(84, 44, 50);
  doc.text('HERITAGE AI — EPIGRAPHIC REPORT', margin, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(102, 94, 85);
  doc.text(`Record Title: ${title}`, margin, y);
  y += 14;
  doc.text(`Generated: ${new Date().toUTCString()}`, margin, y);
  y += 20;

  const script =
    'detected_script' in analysis ? analysis.detected_script : analysis.detectedScript;
  const confidence =
    'script_confidence' in analysis ? analysis.script_confidence : analysis.scriptConfidence;
  const language =
    'detected_language' in analysis ? analysis.detected_language : analysis.detectedLanguage;
  const status =
    'verification_status' in analysis
      ? analysis.verification_status
      : analysis.verificationStatus;
  const transcription =
    'editedTranscription' in analysis && analysis.editedTranscription
      ? analysis.editedTranscription
      : analysis.transcription;
  const historicalContext =
    'historical_context' in analysis
      ? analysis.historical_context
      : analysis.historicalContext;
  const period =
    'possible_period' in analysis ? analysis.possible_period : analysis.possiblePeriod;
  const region =
    'possible_region' in analysis ? analysis.possible_region : analysis.possibleRegion;
  const significance =
    'cultural_significance' in analysis
      ? analysis.cultural_significance
      : analysis.culturalSignificance;

  addHeading('1. Preliminary Script & Verification Metadata');
  addParagraph('Candidate Script', `${script} (${confidence}% preliminary confidence)`);
  addParagraph('Detected Language', language || 'Uncertain');
  addParagraph('Verification Status', status);

  addHeading('2. Transcription & Transliteration');
  addParagraph('Extracted Characters / Transcription', transcription || 'None extracted');
  addParagraph('Romanized Transliteration', analysis.transliteration || 'Not available');

  addHeading('3. Multilingual Translations');
  addParagraph('English Translation', analysis.translation?.english || 'Not available');
  addParagraph('Telugu / Hindi Notes', `Telugu: ${analysis.translation?.telugu || 'N/A'}\nHindi: ${analysis.translation?.hindi || 'N/A'}`);

  addHeading('4. Historical Interpretation & Limitations');
  addParagraph('Possible Period', period);
  addParagraph('Possible Region', region);
  addParagraph('Historical Context', historicalContext);
  addParagraph('Cultural Significance', significance);
  addParagraph(
    'Methodology Disclaimer',
    'AI-assisted preliminary analysis. Not a substitute for formal archaeological provenance or epigraphist verification.',
  );

  const safeFile = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'inscription-report';
  doc.save(`heritage-ai-${safeFile}.pdf`);
}

export function exportAnalysisToJson(
  title: string,
  analysis: InscriptionAnalysisResult | SavedInscription,
) {
  const payload = {
    title,
    exportedAt: new Date().toISOString(),
    ...analysis,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `heritage-ai-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'record'}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
