import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileSearch,
  Globe2,
  Layers,
  ScanSearch,
  ShieldCheck,
  X,
} from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/heritageSamples';
import { useI18n } from '../contexts/I18nContext';
import { SUPPORTED_SCRIPTS } from '../types/heritage';

interface LandingPageProps {
  onGetStarted: () => void;
  onExploreHeritage: () => void;
  onOpenScanner: () => void;
  onOpenAuth: () => void;
  isSignedIn: boolean;
}

type FooterDocKey = 'about' | 'contact' | 'privacy' | 'docs' | null;

const SCRIPT_SPECIMENS: Array<{ name: string; glyph: string; era: string; region: string }> = [
  { name: 'Brahmi', glyph: '𑀥𑀁𑀫', era: 'c. 3rd BCE – 4th CE', region: 'Pan-Indian' },
  { name: 'Tamil-Brahmi', glyph: '𑀢𑀫𑀺𑀵', era: 'c. 3rd BCE – 3rd CE', region: 'Tamilakam' },
  { name: 'Grantha', glyph: '𑌶𑍍𑌰𑍀', era: 'c. 6th – 16th CE', region: 'South India' },
  { name: 'Devanagari', glyph: 'शिला', era: 'c. 10th CE – Present', region: 'Northern & Central' },
  { name: 'Telugu-Kannada', glyph: 'శ్రీ', era: 'c. 5th – 11th CE', region: 'Deccan' },
  { name: 'Ancient Telugu', glyph: 'శాసనం', era: 'c. 6th – 14th CE', region: 'Andhra / Telangana' },
  { name: 'Ancient Kannada', glyph: 'ಶಾಸನ', era: 'c. 5th – 12th CE', region: 'Karnataka' },
  { name: 'Vatteluttu', glyph: 'வட்ட', era: 'c. 5th – 13th CE', region: 'Kerala & Pandya' },
  { name: 'Unknown / Uncertain Script', glyph: '[?]', era: 'Unclassified', region: 'Requires Review' },
];

export function LandingPage({
  onGetStarted,
  onExploreHeritage,
  onOpenScanner,
  onOpenAuth,
  isSignedIn,
}: LandingPageProps) {
  const { t } = useI18n();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activeDoc, setActiveDoc] = useState<FooterDocKey>(null);

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#14110F] text-[#282521] dark:text-[#F3EDE2]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-[#E3DACB] dark:border-[#342B27] bg-[#F8F5EF]/95 dark:bg-[#14110F]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-2xl font-semibold tracking-tight text-[#542C32] dark:text-[#D4AC63] whitespace-nowrap shrink-0"
          >
            Heritage AI
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#665E55] dark:text-[#B6ABA0]"
          >
            <a
              href="#how-it-works"
              className="hover:text-[#542C32] dark:hover:text-[#F3EDE2] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#capabilities"
              className="hover:text-[#542C32] dark:hover:text-[#F3EDE2] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#scripts"
              className="hover:text-[#542C32] dark:hover:text-[#F3EDE2] transition-colors whitespace-nowrap shrink-0"
            >
              Scripts
            </a>
            <button
              type="button"
              onClick={onExploreHeritage}
              className="hover:text-[#542C32] dark:hover:text-[#F3EDE2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explorer
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={isSignedIn ? onOpenScanner : onOpenAuth}
              className="px-4 py-2 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSignedIn ? 'Open Workspace' : t.signIn}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative overflow-hidden border-b border-[#E3DACB] dark:border-[#342B27]">
        <div className="max-w-7xl mx-auto px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs tracking-[0.18em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-4">
              Digital Epigraphy &amp; Cultural Preservation Laboratory
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-[#282521] dark:text-[#F3EDE2] mb-5">
              {t.heroTitle}
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-[#665E55] dark:text-[#B6ABA0] max-w-xl mb-8">
              {t.heroSubtitle} Upload field photographs of temple friezes, rock edicts, pillars, and
              copper-plate charters to preprocess stone textures, classify ancient scripts, extract
              visible characters, and study cautious multilingual translations.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.getStarted}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onExploreHeritage}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-[#C49A52] text-[#542C32] dark:text-[#D4AC63] hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                {t.exploreHeritage}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-[#E3DACB] dark:border-[#342B27] bg-[#EBE3D5] dark:bg-[#251F1C]">
              {!heroImgFailed ? (
                <img
                  src={HERO_BANNER_IMAGE}
                  alt="Ancient Indian carved sandstone temple colonnade with epigraphic inscriptions in golden light"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#542C32]/15 to-[#C49A52]/20">
                  <ScanSearch className="w-10 h-10 text-[#542C32] mb-3" />
                  <p className="font-display text-2xl font-semibold">Epigraphic Stone Archive</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A1411]/90 via-[#1A1411]/55 to-transparent p-6 text-white">
                <p className="text-xs tracking-wider uppercase text-[#E6C584] mb-1">
                  Multimodal Vision &amp; Image Enhancement
                </p>
                <p className="text-sm text-white/90 leading-snug">
                  Side-by-side CLAHE stone contrast enhancement paired with structured paleographic extraction.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Operational / Illustrative Scope Ribbon */}
        <div className="border-t border-[#E3DACB] dark:border-[#342B27] bg-[#F2ECE1]/70 dark:bg-[#1D1816]">
          <div className="max-w-7xl mx-auto px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-[#542C32] dark:text-[#D4AC63]">
                {SUPPORTED_SCRIPTS.length}
              </p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mt-1">
                Ancient Indian script categories supported
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-[#542C32] dark:text-[#D4AC63]">
                6
              </p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mt-1">
                Modern translation outputs (EN / TE / HI / TA / KN / ML)
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-[#542C32] dark:text-[#D4AC63]">
                7-Step
              </p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mt-1">
                Computer-vision preprocessing pipeline
              </p>
            </div>
            <div>
              <p className="font-mono-tabular text-2xl font-semibold text-[#542C32] dark:text-[#D4AC63]">
                3-Tier
              </p>
              <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mt-1">
                AI Generated · Pending Review · Expert Verified
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-16 border-b border-[#E3DACB] dark:border-[#342B27]">
        <div className="max-w-2xl mb-10">
          <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-2">
            Methodology
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold">
            How Heritage AI Assists Epigraphic Research
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            {
              step: '01. Capture & Preprocess',
              body: 'Upload field photographs or capture directly. Apply grayscale normalization, noise filtering, CLAHE contrast boost, sharpening, and binarization.',
            },
            {
              step: '02. Script & OCR Extraction',
              body: 'Preliminary multimodal vision identifies candidate scripts and transcribes visible characters line by line while marking damaged regions.',
            },
            {
              step: '03. Transliteration & Translation',
              body: 'Inspect Romanized IAST transliteration alongside English, Telugu, Hindi, Tamil, Kannada, and Malayalam translations with word-by-word glosses.',
            },
            {
              step: '04. Archive & Expert Review',
              body: 'Edit transcriptions manually, export archival PDF reports, save records to your collection, and submit findings for authorized expert review.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="pt-5 border-t border-[#C49A52]/60"
            >
              <h3 className="font-display text-xl font-semibold mb-2 text-[#282521] dark:text-[#F3EDE2]">
                {item.step}
              </h3>
              <p className="text-sm leading-relaxed text-[#665E55] dark:text-[#B6ABA0]">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="capabilities" className="max-w-7xl mx-auto px-6 py-16 border-b border-[#E3DACB] dark:border-[#342B27]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-2">
              Laboratory Architecture
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold mb-4">
              Built for Responsible Heritage Scholarship
            </h2>
            <p className="text-sm leading-relaxed text-[#665E55] dark:text-[#B6ABA0]">
              Every module distinguishes directly visible glyphs from inferred hypotheses and prohibits
              fabricated historical dates or invented characters.
            </p>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              {
                icon: Layers,
                title: 'Side-by-Side Image Enhancement',
                desc: 'Compare raw weathered photography against contrast-enhanced, sharpened, and thresholded plates with an interactive slider.',
              },
              {
                icon: FileSearch,
                title: 'Editable Line-by-Line Transcription',
                desc: 'Uncertain characters are flagged clearly in amber and damaged stone lacunae are preserved without guesswork.',
              },
              {
                icon: Globe2,
                title: 'Six-Language Translation Suite',
                desc: 'Separate panels for original text, transliteration, English, Telugu, Hindi, Tamil, Kannada, and Malayalam.',
              },
              {
                icon: ShieldCheck,
                title: 'Role-Protected Expert Verification',
                desc: 'Ordinary users cannot self-verify records; authorized epigraphists review uncertain tokens and attach archival citations.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="p-6 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816]"
                >
                  <Icon className="w-5 h-5 text-[#542C32] dark:text-[#D4AC63] mb-3" />
                  <h3 className="font-display text-xl font-semibold mb-2">{feat.title}</h3>
                  <p className="text-sm leading-relaxed text-[#665E55] dark:text-[#B6ABA0]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Supported Scripts */}
      <section id="scripts" className="max-w-7xl mx-auto px-6 py-16 border-b border-[#E3DACB] dark:border-[#342B27]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs tracking-[0.16em] uppercase text-[#542C32] dark:text-[#D4AC63] font-medium mb-2">
              Initial Paleographic Scope
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold">
              Supported Ancient Indian Script Categories
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#542C32] dark:text-[#D4AC63] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            Test an inscription in the scanner
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SCRIPT_SPECIMENS.map((item) => (
            <div
              key={item.name}
              className="p-5 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] flex items-center justify-between gap-4"
            >
              <div>
                <h3 className="font-display text-xl font-semibold">{item.name}</h3>
                <p className="text-xs text-[#665E55] dark:text-[#B6ABA0] mt-1">
                  {item.era} · {item.region}
                </p>
              </div>
              <div className="text-2xl font-display text-[#542C32] dark:text-[#D4AC63] shrink-0 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#251F1C]">
                {item.glyph}
              </div>
            </div>
          ))}
        </div>

        {/* Illustrative Reference Context */}
        <div className="mt-10 p-6 rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-[#F2ECE1]/60 dark:bg-[#1D1816]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#665E55] dark:text-[#B6ABA0] mb-1">
                Illustrative Epigraphic Corpus Context
              </p>
              <p className="text-sm text-[#282521] dark:text-[#F3EDE2]">
                Designed to assist digitization workflows across thousands of documented stone edicts,
                hero stones, temple walls, and copper-plate grants. Actual user statistics in your
                Dashboard reflect only your real analyzed and saved Firestore records.
              </p>
            </div>
            <button
              type="button"
              onClick={onGetStarted}
              className="px-5 py-2.5 rounded-lg bg-[#542C32] hover:bg-[#422126] text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Scanner
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#665E55] dark:text-[#B6ABA0]">
        <div>
          <span className="font-display text-base font-semibold text-[#542C32] dark:text-[#D4AC63] mr-3">
            Heritage AI
          </span>
          <span>Digital Epigraphy &amp; Cultural Preservation Platform</span>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <button type="button" onClick={() => setActiveDoc('about')} className="hover:underline cursor-pointer">
            About
          </button>
          <button type="button" onClick={() => setActiveDoc('docs')} className="hover:underline cursor-pointer">
            Documentation
          </button>
          <button type="button" onClick={() => setActiveDoc('privacy')} className="hover:underline cursor-pointer">
            Privacy Policy
          </button>
          <button type="button" onClick={() => setActiveDoc('contact')} className="hover:underline cursor-pointer">
            Contact
          </button>
        </div>
      </footer>

      {/* Footer Information Modal */}
      {activeDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="max-w-lg w-full rounded-xl border border-[#E3DACB] dark:border-[#342B27] bg-white dark:bg-[#1D1816] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-2xl font-semibold capitalize">
                {activeDoc === 'docs'
                  ? 'Platform Documentation'
                  : activeDoc === 'privacy'
                    ? 'Privacy & Data Ethics'
                    : activeDoc === 'contact'
                      ? 'Research Contact'
                      : 'About Heritage AI'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                aria-label="Close dialog"
                className="p-2 rounded-lg hover:bg-[#F2ECE1] dark:hover:bg-[#251F1C] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-sm leading-relaxed text-[#665E55] dark:text-[#B6ABA0] space-y-3">
              {activeDoc === 'about' && (
                <p>
                  Heritage AI combines server-side computer vision preprocessing with multimodal
                  epigraphic assistance to help researchers, students, and archivists document
                  ancient Indian stone and copper-plate inscriptions responsibly.
                </p>
              )}
              {activeDoc === 'docs' && (
                <>
                  <p>
                    1. Upload a photograph in the AI Scanner and refine visibility using grayscale,
                    noise removal, CLAHE contrast, sharpening, and adaptive binarization.
                  </p>
                  <p>
                    2. Review preliminary script classification, editable line-by-line transcription,
                    and 6-language translations. AI results are always labeled preliminary until
                    verified by an authorized epigraphist.
                  </p>
                </>
              )}
              {activeDoc === 'privacy' && (
                <p>
                  Uploaded images are processed transiently on the server and never stored unless you
                  explicitly save an inscription record to your authenticated Firestore collection.
                  Your profile email is strictly isolated by security rules.
                </p>
              )}
              {activeDoc === 'contact' && (
                <p>
                  For institutional partnerships, epigraphy dataset integration, or expert reviewer
                  onboarding, contact the Heritage AI curatorial team via your administrator
                  account.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
