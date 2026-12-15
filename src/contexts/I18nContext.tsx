import React, { createContext, useContext, useState } from 'react';
import type { SupportedLanguageCode } from '../types/heritage';

interface UiCopy {
  navScanner: string;
  navExplorer: string;
  navCollection: string;
  navReview: string;
  navDashboard: string;
  heroTitle: string;
  heroSubtitle: string;
  getStarted: string;
  exploreHeritage: string;
  analyzeBtn: string;
  saveToArchive: string;
  exportPdf: string;
  signIn: string;
  signOut: string;
}

const DICTIONARY: Record<SupportedLanguageCode, UiCopy> = {
  en: {
    navScanner: 'Scanner',
    navExplorer: 'Explorer',
    navCollection: 'Collection',
    navReview: 'Expert Review',
    navDashboard: 'Dashboard',
    heroTitle: 'Discover the Stories Written in Stone.',
    heroSubtitle: 'Preserving ancient civilizations through Artificial Intelligence.',
    getStarted: 'Get Started',
    exploreHeritage: 'Explore Heritage',
    analyzeBtn: 'Analyze Inscription',
    saveToArchive: 'Save to Collection',
    exportPdf: 'Export PDF',
    signIn: 'Sign In',
    signOut: 'Sign Out',
  },
  te: {
    navScanner: 'స్కానర్',
    navExplorer: 'అన్వేషణ',
    navCollection: 'సేకరణ',
    navReview: 'నిపుణుల సమీక్ష',
    navDashboard: 'డ్యాష్‌బోర్డ్',
    heroTitle: 'శిలలపై చెక్కిన చరిత్రను కనుగొనండి.',
    heroSubtitle: 'కృత్రిమ మేధస్సు ద్వారా ప్రాచీన నాగరికతల సంరక్షణ.',
    getStarted: 'ప్రారంభించండి',
    exploreHeritage: 'వారసత్వాన్ని అన్వేషించండి',
    analyzeBtn: 'శాసనాన్ని విశ్లేషించండి',
    saveToArchive: 'సేకరణలో భద్రపరచండి',
    exportPdf: 'PDF ఎగుమతి',
    signIn: 'సైన్ ఇన్',
    signOut: 'సైన్ అవుట్',
  },
  hi: {
    navScanner: 'स्कैनर',
    navExplorer: 'अन्वेषण',
    navCollection: 'संग्रह',
    navReview: 'विशेषज्ञ समीक्षा',
    navDashboard: 'डैशबोर्ड',
    heroTitle: 'पत्थरों में लिखी कहानियाँ खोजें।',
    heroSubtitle: 'कृत्रिम बुद्धिमत्ता के माध्यम से प्राचीन सभ्यताओं का संरक्षण।',
    getStarted: 'शुरू करें',
    exploreHeritage: 'विरासत देखें',
    analyzeBtn: 'शिलालेख का विश्लेषण करें',
    saveToArchive: 'संग्रह में सहेजें',
    exportPdf: 'PDF निर्यात',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
  },
  ta: {
    navScanner: 'ஸ்கேனர்',
    navExplorer: 'ஆய்வு',
    navCollection: 'தொகுப்பு',
    navReview: 'நிபுணர் ஆய்வு',
    navDashboard: 'டாஷ்போர்டு',
    heroTitle: 'கற்களில் எழுதப்பட்ட கதைகளைக் கண்டறியுங்கள்.',
    heroSubtitle: 'செயற்கை நுண்ணறிவு மூலம் பண்டைய நாகரிகங்களைப் பாதுகாத்தல்.',
    getStarted: 'தொடங்குங்கள்',
    exploreHeritage: 'பாரம்பரியத்தை ஆராயுங்கள்',
    analyzeBtn: 'கல்வெட்டை பகுப்பாய்வு செய்',
    saveToArchive: 'தொகுப்பில் சேமி',
    exportPdf: 'PDF ஏற்றுமதி',
    signIn: 'உள்நுழைக',
    signOut: 'வெளியேறு',
  },
  kn: {
    navScanner: 'ಸ್ಕ್ಯಾನರ್',
    navExplorer: 'ಅನ್ವೇಷಣೆ',
    navCollection: 'ಸಂಗ್ರಹ',
    navReview: 'ತಜ್ಞರ ಪರಿಶೀಲನೆ',
    navDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    heroTitle: 'ಶಿಲೆಗಳಲ್ಲಿ ಕೆತ್ತಿದ ಕಥೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.',
    heroSubtitle: 'ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆಯ ಮೂಲಕ ಪ್ರಾಚೀನ ನಾಗರಿಕತೆಗಳ ಸಂರಕ್ಷಣೆ.',
    getStarted: 'ಪ್ರಾರಂಭಿಸಿ',
    exploreHeritage: 'ಪರಂಪರೆ ವೀಕ್ಷಿಸಿ',
    analyzeBtn: 'ಶಾಸನವನ್ನು ವಿಶ್ಲೇಷಿಸಿ',
    saveToArchive: 'ಸಂಗ್ರಹದಲ್ಲಿ ಉಳಿಸಿ',
    exportPdf: 'PDF ರಫ್ತು',
    signIn: 'ಸೈನ್ ಇನ್',
    signOut: 'ಸೈನ್ ಔಟ್',
  },
  ml: {
    navScanner: 'സ്കാനർ',
    navExplorer: 'പര്യവേക്ഷണം',
    navCollection: 'ശേഖരം',
    navReview: 'വിദഗ്ധ അവലോകനം',
    navDashboard: 'ഡാഷ്‌ബോർഡ്',
    heroTitle: 'ശിലകളിൽ എഴുതിയ കഥകൾ കണ്ടെത്തുക.',
    heroSubtitle: 'നിർമ്മിത ബുദ്ധിയിലൂടെ പുരാതന സംസ്കാരങ്ങളുടെ സംരക്ഷണം.',
    getStarted: 'ആരംഭിക്കുക',
    exploreHeritage: 'പൈതൃകം പര്യവേക്ഷണം ചെയ്യുക',
    analyzeBtn: 'ലിഖിതം വിശകലനം ചെയ്യുക',
    saveToArchive: 'ശേഖരത്തിൽ സൂക്ഷിക്കുക',
    exportPdf: 'PDF എക്സ്പോർട്ട്',
    signIn: 'സൈൻ ഇൻ',
    signOut: 'സൈൻ ഔട്ട്',
  },
};

interface I18nContextValue {
  lang: SupportedLanguageCode;
  setLang: (code: SupportedLanguageCode) => void;
  t: UiCopy;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: DICTIONARY.en,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SupportedLanguageCode>(() => {
    try {
      const saved = localStorage.getItem('heritage_ai_lang') as SupportedLanguageCode | null;
      return saved && DICTIONARY[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = (code: SupportedLanguageCode) => {
    setLangState(code);
    try {
      localStorage.setItem('heritage_ai_lang', code);
    } catch {
      // ignore
    }
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t: DICTIONARY[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
