/**
 * EDONRA Hindi & Multilingual Pronunciation Pipeline
 * 
 * Provides Devanagari-aware phoneme/grapheme normalization,
 * Hinglish-to-Devanagari phonetic mapping, conversational phrase polishing,
 * symbol expansion, and natural pronunciation of "EDONRA" (एडोनरा / Edonra).
 */

import { ROMAN_TO_BHOJPURI_LEXICON } from './purvanchalBhojpuriKnowledge';

// Comprehensive Lexicon of commonly used Hindi & Hinglish conversational words
const HINGLISH_TO_DEVANAGARI_LEXICON: Record<string, string> = {
  // Purvanchal Bhojpuri Roman-to-Devanagari integration
  ...ROMAN_TO_BHOJPURI_LEXICON,

  // Greetings & Courtesies
  namaste: 'नमस्ते',
  namaskar: 'नमस्कार',
  pranam: 'प्रणाम',
  dhanyawad: 'धन्यवाद',
  dhanyavaad: 'धन्यवाद',
  shukriya: 'शुक्रिया',
  alvida: 'अलविदा',
  swagat: 'स्वागत',

  // Pronouns & Demonstratives
  aap: 'आप',
  aapka: 'आपका',
  aapki: 'आपकी',
  aapke: 'आपके',
  aapko: 'आपको',
  aapse: 'आपसे',
  main: 'मैं',
  mera: 'मेरा',
  meri: 'मेरी',
  mere: 'मेरे',
  mujhe: 'मुझे',
  mujhse: 'मुझसे',
  tum: 'तुम',
  tumhara: 'तुम्हारा',
  tumhari: 'तुम्हारी',
  tumhare: 'तुम्हारे',
  tumhein: 'तुम्हें',
  tumhe: 'तुम्हें',
  hum: 'हम',
  hamara: 'हमारा',
  hamari: 'हमारी',
  hamare: 'हमारे',
  humein: 'हमें',
  hume: 'हमें',
  yah: 'यह',
  ye: 'ये',
  yeh: 'यह',
  vah: 'वह',
  vo: 'वो',
  woh: 'वह',
  wo: 'वो',
  unka: 'उनका',
  unki: 'उनकी',
  unke: 'उनके',
  unhe: 'उन्हें',
  unhein: 'उन्हें',
  inka: 'इनका',
  inki: 'इनकी',
  inke: 'इनके',
  inhein: 'इन्हें',
  inhe: 'इन्हें',

  // Question words
  kya: 'क्या',
  kyon: 'क्यों',
  kyu: 'क्यों',
  kyun: 'क्यों',
  kahan: 'कहाँ',
  kaha: 'कहाँ',
  kidhar: 'किधर',
  kaise: 'कैसे',
  kaisa: 'कैसा',
  kaisi: 'कैसी',
  kab: 'कब',
  kitna: 'कितना',
  kitni: 'कितनी',
  kitne: 'कितने',
  kaun: 'कौन',
  kiska: 'किसका',
  kiski: 'किसकी',
  kiske: 'किसके',
  kisko: 'किसको',
  kisse: 'किससे',

  // Common verbs & auxiliaries
  hai: 'है',
  hain: 'हैं',
  ho: 'हो',
  hoon: 'हूँ',
  hun: 'हूँ',
  tha: 'था',
  thi: 'थी',
  the: 'थे',
  raha: 'रहा',
  rahi: 'रही',
  rahe: 'रहे',
  karna: 'करना',
  karo: 'करो',
  kariye: 'करिए',
  kijiye: 'कीजिए',
  kar: 'कर',
  karte: 'करते',
  karti: 'करती',
  karta: 'करता',
  sakte: 'सकते',
  sakti: 'सकती',
  sakta: 'सकता',
  sakenge: 'सकेंगे',
  chahiye: 'चाहिए',
  padhna: 'पढ़ना',
  padho: 'पढ़ो',
  padhiye: 'पढ़िए',
  padh: 'पढ़',
  padhai: 'पढ़ाई',
  padhaiye: 'पढ़ाइए',
  seekhna: 'सीखना',
  seekhein: 'सीखें',
  seekho: 'सीखो',
  samajhna: 'समझना',
  samajh: 'समझ',
  samjhe: 'समझे',
  samjha: 'समझा',
  samjhi: 'समझी',
  batao: 'बताओ',
  bataiye: 'बताइए',
  bata: 'बता',
  batana: 'बताना',
  bolna: 'बोलना',
  bolo: 'बोलो',
  boliye: 'बोलिए',
  sunna: 'सुनना',
  suno: 'सुनो',
  suniye: 'सुनिए',
  dekhna: 'देखना',
  dekho: 'देखो',
  dekhiye: 'देखिए',
  aana: 'आना',
  aao: 'आओ',
  aaiye: 'आइए',
  jaana: 'जाना',
  jaao: 'जाओ',
  jaiye: 'जाइए',
  hona: 'होना',
  hoga: 'होगा',
  hogi: 'होगी',
  honge: 'होंगे',
  chal: 'चल',
  chalo: 'चलो',
  chaliye: 'चलिए',
  shuru: 'शुरू',
  khatam: 'खत्म',

  // Adjectives, adverbs & particles
  achha: 'अच्छा',
  achha_hi: 'अच्छा ही',
  achhi: 'अच्छी',
  achhe: 'अच्छे',
  theek: 'ठीक',
  sahi: 'सही',
  galat: 'गलत',
  bilkul: 'बिल्कुल',
  zaroor: 'ज़रूर',
  zarur: 'ज़रूर',
  pakka: 'पक्का',
  bhi: 'भी',
  to: 'तो',
  hi: 'ही',
  na: 'ना',
  nahi: 'नहीं',
  nahin: 'नहीं',
  mat: 'मत',
  bahut: 'बहुत',
  thoda: 'थोड़ा',
  thodi: 'थोड़ी',
  thode: 'थोड़े',
  zyada: 'ज़्यादा',
  jyada: 'ज़्यादा',
  kam: 'कम',
  sab: 'सब',
  kuch: 'कुछ',
  koyi: 'कोई',
  koi: 'कोई',
  aaj: 'आज',
  kal: 'कल',
  parso: 'परसों',
  ab: 'अब',
  abhi: 'अभी',
  pehle: 'पहले',
  baad: 'बाद',
  hamesha: 'हमेशा',
  kabhi: 'कभी',
  dost: 'दोस्त',
  madad: 'मदद',
  sahayata: 'सहायता',
  tayari: 'तैयारी',
  taiyari: 'तैयारी',
  taiyaari: 'तैयारी',
  taiyar: 'तैयार',
  aasan: 'आसान',
  kathin: 'कठिन',
  mushkil: 'मुश्किल',
  zaruri: 'ज़रूरी',
  zaroori: 'ज़रूरी',
  sawal: 'सवाल',
  jawab: 'जवाब',
  prashna: 'प्रश्न',
  uttar: 'उत्तर',
};

// Conversational Hindi Phrases that require exact, natural phrasing
const CONVERSATIONAL_PHRASE_MAPPINGS: Array<{ pattern: RegExp; replacement: string }> = [
  // Samajh gaya / gayi
  { pattern: /\b(samajh\s+gaya)\b/gi, replacement: 'समझ गया' },
  { pattern: /\b(samajh\s+gayi)\b/gi, replacement: 'समझ गई' },
  { pattern: /\b(samajh\s+raha\s+hoon|samajh\s+raha\s+hun)\b/gi, replacement: 'समझ रहा हूँ' },
  { pattern: /\b(samajh\s+rahi\s+hoon|samajh\s+rahi\s+hun)\b/gi, replacement: 'समझ रही हूँ' },
  
  // Ek minute / Ek pal
  { pattern: /\b(ek\s+minute|ek\s+min)\b/gi, replacement: 'एक मिनट' },
  { pattern: /\b(ek\s+pal)\b/gi, replacement: 'एक पल' },
  
  // Theek hai / Koi baat nahi
  { pattern: /\b(theek\s+hai|thik\s+hai)\b/gi, replacement: 'ठीक है' },
  { pattern: /\b(koi\s+baat\s+nahi|koyi\s+baat\s+nahi|koi\s+baat\s+nahin)\b/gi, replacement: 'कोई बात नहीं' },
  
  // Bilkul / Zaroor
  { pattern: /\b(bilkul\s+sahi)\b/gi, replacement: 'बिल्कुल सही' },
  { pattern: /\b(aap\s+sahi\s+keh\s+rahe\s+hain)\b/gi, replacement: 'आप सही कह रहे हैं' },
  { pattern: /\b(zaroor|zarur)\b/gi, replacement: 'ज़रूर' },

  // Help & assistance
  { pattern: /\b(main\s+aapki\s+madad\s+karta\s+hoon|main\s+aapki\s+madad\s+karta\s+hun)\b/gi, replacement: 'मैं आपकी मदद करता हूँ' },
  { pattern: /\b(main\s+aapki\s+madad\s+karti\s+hoon|main\s+aapki\s+madad\s+karti\s+hun)\b/gi, replacement: 'मैं आपकी मदद करती हूँ' },
  { pattern: /\b(main\s+aapki\s+madad\s+kar\s+sakta\s+hoon|main\s+aapki\s+madad\s+kar\s+sakta\s+hun)\b/gi, replacement: 'मैं आपकी मदद कर सकता हूँ' },
  { pattern: /\b(main\s+aapki\s+madad\s+kar\s+sakti\s+hoon|main\s+aapki\s+madad\s+kar\s+sakti\s+hun)\b/gi, replacement: 'मैं आपकी मदद कर सकती हूँ' },

  // Let's start
  { pattern: /\b(chalo\s+shuru\s+karte\s+hain|chaliye\s+shuru\s+karte\s+hain)\b/gi, replacement: 'चलिए शुरू करते हैं' },
  { pattern: /\b(shuru\s+karein|shuru\s+karen)\b/gi, replacement: 'शुरू करें' },
  { pattern: /\b(aaj\s+hum\s+padhai\s+shuru\s+karte\s+hain)\b/gi, replacement: 'आज हम पढ़ाई शुरू करते हैं।' },
  
  // Questions
  { pattern: /\b(aap\s+kya\s+jaanna\s+chahte\s+hain|aap\s+kya\s+janna\s+chahte\s+hain)\b/gi, replacement: 'आप क्या जानना चाहते हैं?' },
  { pattern: /\b(aap\s+kaise\s+hain|aap\s+kese\s+hain)\b/gi, replacement: 'आप कैसे हैं?' },
  { pattern: /\b(aaj\s+padhai\s+kaisi\s+chal\s+rahi\s+hai)\b/gi, replacement: 'आज पढ़ाई कैसी चल रही है?' },
  { pattern: /\b(aapko\s+kya\s+samajh\s+nahi\s+aa\s+raha\s+hai)\b/gi, replacement: 'आपको क्या समझ नहीं आ रहा है?' },
  
  // Ready to help
  { pattern: /\b(edonra\s+aapki\s+madad\s+karne\s+ke\s+liye\s+taiyar\s+hai)\b/gi, replacement: 'एडोनरा आपकी मदद करने के लिए तैयार है।' },
  { pattern: /\b(chaliye\s+ise\s+aasan\s+tareeqe\s+se\s+samajhte\s+hain|chaliye\s+ise\s+aasan\s+tarike\s+se\s+samajhte\s+hain)\b/gi, replacement: 'चलिए इसे आसान तरीके से समझते हैं।' },
];

// Common Hindi spelling / nukta variations normalization
const DEVANAGARI_REPLACEMENTS: Array<{ pattern: RegExp; replacement: string }> = [
  // EDONRA naming normalization
  { pattern: /\bE[-.\s]?D[-.\s]?O[-.\s]?N[-.\s]?R[-.\s]?A\b/gi, replacement: 'एडोनरा' },
  { pattern: /\bEDONRA\b/gi, replacement: 'एडोनरा' },
  { pattern: /एदोन्ड्रा/g, replacement: 'एडोनरा' },
  { pattern: /एडोंरा/g, replacement: 'एडोनरा' },
  { pattern: /एडॉनरा/g, replacement: 'एडोनरा' },

  // Common Devanagari spelling enhancements for smooth acoustic phonetics
  { pattern: /\bनही\b/g, replacement: 'नहीं' },
  { pattern: /\bहूँ\b/g, replacement: 'हूँ' },
  { pattern: /\bहूं\b/g, replacement: 'हूँ' },
  { pattern: /\bहै\s+है\b/g, replacement: 'है' },
  { pattern: /\bहैं\s+हैं\b/g, replacement: 'हैं' },
  { pattern: /\bक्युकी\b|\bक्युंकि\b|\bक्युँकि\b/g, replacement: 'क्योंकि' },
  { pattern: /\bक्योकि\b/g, replacement: 'क्योंकि' },
  { pattern: /\bकहा\s*\?/g, replacement: 'कहाँ?' },
  { pattern: /\bज्यादा\b/g, replacement: 'ज़्यादा' },
  { pattern: /\bजरूर\b/g, replacement: 'ज़रूर' },
  { pattern: /\bजरूरी\b/g, replacement: 'ज़रूरी' },
  { pattern: /\bसाफ\b/g, replacement: 'साफ़' },
];

// LRU In-Memory Cache for fast repeated normalization
const normalizationCache = new Map<string, string>();
const MAX_CACHE_SIZE = 400;

/**
 * Detects whether the given text is primarily Hindi (Devanagari or Hinglish) or English
 */
export function detectLanguageContext(text: string): 'hindi' | 'hinglish' | 'english' {
  if (!text) return 'english';

  // Check if text has Devanagari characters
  const devanagariCount = (text.match(/[\u0900-\u097F]/g) || []).length;
  if (devanagariCount > 4) {
    return 'hindi';
  }

  // Check for common Hinglish markers
  const words = text.toLowerCase().split(/\s+/);
  let hinglishMatches = 0;
  for (const word of words) {
    const cleanWord = word.replace(/[^a-z]/g, '');
    if (cleanWord && HINGLISH_TO_DEVANAGARI_LEXICON[cleanWord]) {
      hinglishMatches++;
    }
  }

  if (hinglishMatches >= 2 || (words.length <= 4 && hinglishMatches >= 1)) {
    return 'hinglish';
  }

  return devanagariCount > 0 ? 'hindi' : 'english';
}

/**
 * Converts numbers, symbols, and mathematical notation into natural spoken Hindi
 */
function expandSymbolsForHindi(text: string): string {
  return text
    .replace(/%/g, ' प्रतिशत ')
    .replace(/₹\s*(\d+)/g, '$1 रुपये')
    .replace(/Rs\.?\s*(\d+)/gi, '$1 रुपये')
    .replace(/&/g, ' और ')
    .replace(/\+/g, ' प्लस ')
    .replace(/=/g, ' बराबर ')
    .replace(/°C/gi, ' डिग्री सेल्सियस ')
    .replace(/°F/gi, ' डिग्री फारेनहाइट ')
    .replace(/\bvs\.?\b/gi, ' बनाम ')
    .replace(/×/g, ' गुणा ')
    .replace(/÷/g, ' भागे ');
}

/**
 * Cleans markdown, formatting artifacts, and code blocks
 */
function stripMarkdownAndArtifacts(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' यहाँ कोड दिया गया है। ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\$\$([\s\S]*?)\$\$/g, ' $1 ')
    .replace(/\$([^\$]+)\$/g, ' $1 ')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1 बटा $2')
    .replace(/\\sqrt\{([^}]+)\}/g, '$1 का वर्गमूल')
    .replace(/\\approx/g, ' लगभग ')
    .replace(/\\times/g, ' गुणा ')
    .replace(/\\div/g, ' भागे ')
    .replace(/\\pm/g, ' प्लस या माइनस ')
    .replace(/\\leq?/g, ' कम या बराबर ')
    .replace(/\\geq?/g, ' अधिक या बराबर ')
    .replace(/\\neq/g, ' बराबर नहीं ')
    .replace(/\\pi/g, ' पाई ')
    .replace(/!\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/#{1,6}\s+/g, '')
    .replace(/[*_~]{1,3}(.*?)[*_~]{1,3}/g, '$1')
    .replace(/^\s*>\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\|.*?\|/g, ' ')
    .replace(/---+/g, ' ');
}

/**
 * Converts conversational Hinglish tokens to Devanagari in mixed sentences
 * while preserving valid English technical terms (e.g., "AI", "Physics", "Chemistry", "formula", "revision").
 */
function transliterateHinglishWords(text: string): string {
  // Apply full phrase mappings first
  let result = text;
  for (const { pattern, replacement } of CONVERSATIONAL_PHRASE_MAPPINGS) {
    result = result.replace(pattern, replacement);
  }

  // Token-by-token normalization for remaining common Hinglish vocabulary
  const tokens = result.split(/(\s+|[.,!?;:()[\]{}।])/);
  const processedTokens = tokens.map((token) => {
    const trimmedLower = token.trim().toLowerCase();
    if (!trimmedLower) return token;

    // Check if token matches our Hinglish lexicon
    if (HINGLISH_TO_DEVANAGARI_LEXICON[trimmedLower]) {
      return HINGLISH_TO_DEVANAGARI_LEXICON[trimmedLower];
    }
    return token;
  });

  return processedTokens.join('');
}

/**
 * Master Hindi & Multilingual Voice Pronunciation Pipeline
 * Takes raw response text and converts it into phonetically pristine,
 * naturally articulated speech text for the TTS engine.
 */
export function normalizeTextForHindiSpeech(rawText: string): string {
  if (!rawText) return '';

  const cacheKey = rawText.slice(0, 300);
  if (normalizationCache.has(cacheKey)) {
    return normalizationCache.get(cacheKey)!;
  }

  // 1. Strip code, markdown formatting, formulas
  let cleaned = stripMarkdownAndArtifacts(rawText);

  // 2. Language context analysis
  const langContext = detectLanguageContext(cleaned);

  if (langContext === 'hindi' || langContext === 'hinglish') {
    // 3. Symbol & unit expansion
    cleaned = expandSymbolsForHindi(cleaned);

    // 4. Transliterate Hinglish conversational words to Devanagari
    if (langContext === 'hinglish') {
      cleaned = transliterateHinglishWords(cleaned);
    }

    // 5. Apply Devanagari spelling & phonetic rules
    for (const { pattern, replacement } of DEVANAGARI_REPLACEMENTS) {
      cleaned = cleaned.replace(pattern, replacement);
    }

    // 6. Ensure EDONRA is strictly pronounced as "एडोनरा" in Hindi/Hinglish
    cleaned = cleaned
      .replace(/\bE[-.\s]?D[-.\s]?O[-.\s]?N[-.\s]?R[-.\s]?A\b/gi, 'एडोनरा')
      .replace(/\bEDONRA\b/gi, 'एडोनरा')
      .replace(/\bEdonra\b/g, 'एडोनरा');

    // 7. Ensure Devanagari danda '।' or periods have natural breathing spaces for intonation
    cleaned = cleaned
      .replace(/।+/g, '। ')
      .replace(/\?+/g, '? ')
      .replace(/!+/g, '! ')
      .replace(/,+/g, ', ');
  } else {
    // English context
    cleaned = cleaned
      .replace(/\bE[-.\s]?D[-.\s]?O[-.\s]?N[-.\s]?R[-.\s]?A\b/gi, 'Edonra')
      .replace(/\bEDONRA\b/g, 'Edonra')
      .replace(/एदोन्ड्रा/g, 'एडोनरा');
  }

  // Clean whitespace
  const finalSpeechText = cleaned.replace(/\s+/g, ' ').trim();

  // Save to LRU cache
  if (normalizationCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = normalizationCache.keys().next().value;
    if (oldestKey) normalizationCache.delete(oldestKey);
  }
  normalizationCache.set(cacheKey, finalSpeechText);

  return finalSpeechText;
}
