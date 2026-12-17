/**
 * UP Purvanchal Bhojpuri Internal Linguistic Knowledge Layer
 * Specifically encodes the dialect, grammar, lexicon, idioms, phonetics,
 * and conversational patterns of Eastern Uttar Pradesh (Purvanchal).
 * 
 * Target Region: Varanasi (Banaras), Gorakhpur, Azamgarh, Ghazipur, Ballia,
 * Jaunpur, Deoria, Mirzapur, Chandauli, Basti, Mau, Sant Kabir Nagar,
 * Siddharthnagar, Maharajganj.
 */

export interface BhojpuriLexiconEntry {
  bhojpuri: string;
  hindiEquivalent: string;
  englishMeaning: string;
  category: 'pronoun' | 'verb' | 'auxiliary' | 'question' | 'adjective' | 'particle' | 'idiom';
  purvanchalForm: string;
}

export const PURVANCHAL_BHOJPURI_LEXICON: BhojpuriLexiconEntry[] = [
  // Pronouns & Honorifics
  { bhojpuri: 'रउवा', hindiEquivalent: 'आप', englishMeaning: 'you (respectful/formal)', category: 'pronoun', purvanchalForm: 'रउवा / रउरा' },
  { bhojpuri: 'रउरा', hindiEquivalent: 'आप', englishMeaning: 'you (polite/formal)', category: 'pronoun', purvanchalForm: 'रउरा' },
  { bhojpuri: 'हम', hindiEquivalent: 'मैं / हम', englishMeaning: 'I / we', category: 'pronoun', purvanchalForm: 'हम' },
  { bhojpuri: 'हमनी', hindiEquivalent: 'हम सब / हम लोग', englishMeaning: 'we / us', category: 'pronoun', purvanchalForm: 'हमनी / हमनी के' },
  { bhojpuri: 'तू', hindiEquivalent: 'तू / तुम', englishMeaning: 'you (casual)', category: 'pronoun', purvanchalForm: 'तू' },
  { bhojpuri: 'तोंह', hindiEquivalent: 'तुम', englishMeaning: 'you', category: 'pronoun', purvanchalForm: 'तोंह / तोहरा' },
  { bhojpuri: 'तोहार', hindiEquivalent: 'तुम्हारा / आपका', englishMeaning: 'your', category: 'pronoun', purvanchalForm: 'तोहार / तोहरे' },
  { bhojpuri: 'हमार', hindiEquivalent: 'मेरा / हमारा', englishMeaning: 'my / our', category: 'pronoun', purvanchalForm: 'हमार / हमरे' },
  { bhojpuri: 'आपन', hindiEquivalent: 'अपना', englishMeaning: 'own / oneself', category: 'pronoun', purvanchalForm: 'आपन' },
  { bhojpuri: 'ई', hindiEquivalent: 'यह', englishMeaning: 'this / he / she (proximal)', category: 'pronoun', purvanchalForm: 'ई' },
  { bhojpuri: 'ऊ', hindiEquivalent: 'वह', englishMeaning: 'that / he / she (distal)', category: 'pronoun', purvanchalForm: 'ऊ' },
  { bhojpuri: 'एह', hindiEquivalent: 'इस', englishMeaning: 'this (oblique)', category: 'pronoun', purvanchalForm: 'एह' },
  { bhojpuri: 'ओह', hindiEquivalent: 'उस', englishMeaning: 'that (oblique)', category: 'pronoun', purvanchalForm: 'ओह' },
  { bhojpuri: 'इनकर', hindiEquivalent: 'इनका', englishMeaning: 'his / her (proximal polite)', category: 'pronoun', purvanchalForm: 'इनकर' },
  { bhojpuri: 'उनकर', hindiEquivalent: 'उनका', englishMeaning: 'his / her / their (distal polite)', category: 'pronoun', purvanchalForm: 'उनकर' },
  { bhojpuri: 'एहनी के', hindiEquivalent: 'इन लोगों का', englishMeaning: 'their / these people', category: 'pronoun', purvanchalForm: 'एहनी के' },
  { bhojpuri: 'ओहनी के', hindiEquivalent: 'उन लोगों का', englishMeaning: 'their / those people', category: 'pronoun', purvanchalForm: 'ओहनी के' },

  // Auxiliary & State Verbs (Purvanchal specific forms)
  { bhojpuri: 'बा', hindiEquivalent: 'है', englishMeaning: 'is / exists', category: 'auxiliary', purvanchalForm: 'बा' },
  { bhojpuri: 'बाटे', hindiEquivalent: 'है', englishMeaning: 'is (emphatic)', category: 'auxiliary', purvanchalForm: 'बाटे' },
  { bhojpuri: 'बानी', hindiEquivalent: 'हूँ / हैं', englishMeaning: 'am / are (1st & 2nd formal)', category: 'auxiliary', purvanchalForm: 'बानी' },
  { bhojpuri: 'बाड़', hindiEquivalent: 'हो', englishMeaning: 'are (2nd casual)', category: 'auxiliary', purvanchalForm: 'बाड़ / बाड़ा' },
  { bhojpuri: 'बाड़ू', hindiEquivalent: 'हो (स्त्रीलिंग)', englishMeaning: 'are (2nd feminine casual)', category: 'auxiliary', purvanchalForm: 'बाड़ू' },
  { bhojpuri: 'बाड़न', hindiEquivalent: 'हैं', englishMeaning: 'are (3rd plural/polite)', category: 'auxiliary', purvanchalForm: 'बाड़न' },
  { bhojpuri: 'हवे', hindiEquivalent: 'है', englishMeaning: 'is / represents', category: 'auxiliary', purvanchalForm: 'हवे / हवें' },
  { bhojpuri: 'नइखे', hindiEquivalent: 'नहीं है', englishMeaning: 'is not', category: 'auxiliary', purvanchalForm: 'नइखे' },
  { bhojpuri: 'नइखीं', hindiEquivalent: 'नहीं हूँ / नहीं हैं', englishMeaning: 'am not / are not (polite)', category: 'auxiliary', purvanchalForm: 'नइखीं' },
  { bhojpuri: 'नइखन', hindiEquivalent: 'नहीं हैं', englishMeaning: 'are not (plural)', category: 'auxiliary', purvanchalForm: 'नइखन' },
  { bhojpuri: 'रहल', hindiEquivalent: 'था / रहा', englishMeaning: 'was / remained', category: 'auxiliary', purvanchalForm: 'रहल' },
  { bhojpuri: 'रहनी', hindiEquivalent: 'था / थे', englishMeaning: 'was / were (1st person)', category: 'auxiliary', purvanchalForm: 'रहनी / रहलीं' },
  { bhojpuri: 'भइल', hindiEquivalent: 'हुआ', englishMeaning: 'happened / became', category: 'auxiliary', purvanchalForm: 'भइल' },

  // Action Verbs (Infinitive & Conjugation patterns)
  { bhojpuri: 'करल', hindiEquivalent: 'करना', englishMeaning: 'to do', category: 'verb', purvanchalForm: 'करल (करत बानी / करब)' },
  { bhojpuri: 'कइल', hindiEquivalent: 'किया', englishMeaning: 'did', category: 'verb', purvanchalForm: 'कइल / कइलीं' },
  { bhojpuri: 'समझल', hindiEquivalent: 'समझना', englishMeaning: 'to understand', category: 'verb', purvanchalForm: 'समझल / समझल जाव' },
  { bhojpuri: 'बूझल', hindiEquivalent: 'बूझना / जानना', englishMeaning: 'to comprehend / fathom', category: 'verb', purvanchalForm: 'बूझल / बुझाता' },
  { bhojpuri: 'पढ़ल', hindiEquivalent: 'पढ़ना', englishMeaning: 'to study / read', category: 'verb', purvanchalForm: 'पढ़ल / पढ़ल जाई' },
  { bhojpuri: 'सिखल', hindiEquivalent: 'सीखना', englishMeaning: 'to learn', category: 'verb', purvanchalForm: 'सिखल' },
  { bhojpuri: 'बतावल', hindiEquivalent: 'बताना', englishMeaning: 'to explain / tell', category: 'verb', purvanchalForm: 'बतावल / बतावत बानी' },
  { bhojpuri: 'बोलल', hindiEquivalent: 'बोलना', englishMeaning: 'to speak', category: 'verb', purvanchalForm: 'बोलल' },
  { bhojpuri: 'सुनल', hindiEquivalent: 'सुनना', englishMeaning: 'to listen', category: 'verb', purvanchalForm: 'सुनल / सुनीं' },
  { bhojpuri: 'देखल', hindiEquivalent: 'देखना', englishMeaning: 'to see / observe', category: 'verb', purvanchalForm: 'देखल / देखल जाव' },
  { bhojpuri: 'आवल', hindiEquivalent: 'आना', englishMeaning: 'to come', category: 'verb', purvanchalForm: 'आवल / आईब / आईल' },
  { bhojpuri: 'जायल', hindiEquivalent: 'जाना', englishMeaning: 'to go', category: 'verb', purvanchalForm: 'जायल / जाईब / गइल' },
  { bhojpuri: 'होखल', hindiEquivalent: 'होना', englishMeaning: 'to be / happen', category: 'verb', purvanchalForm: 'होखल / होई / भइल' },

  // Question Markers
  { bhojpuri: 'का', hindiEquivalent: 'क्या', englishMeaning: 'what', category: 'question', purvanchalForm: 'का' },
  { bhojpuri: 'काहे', hindiEquivalent: 'क्यों', englishMeaning: 'why', category: 'question', purvanchalForm: 'काहे / काहे खातिर' },
  { bhojpuri: 'कइसे', hindiEquivalent: 'कैसे', englishMeaning: 'how', category: 'question', purvanchalForm: 'कइसे / कवने तरे' },
  { bhojpuri: 'कहवाँ', hindiEquivalent: 'कहाँ', englishMeaning: 'where', category: 'question', purvanchalForm: 'कहवाँ / कहाँ' },
  { bhojpuri: 'कब', hindiEquivalent: 'कब', englishMeaning: 'when', category: 'question', purvanchalForm: 'कब / कवने समे' },
  { bhojpuri: 'के', hindiEquivalent: 'कौन', englishMeaning: 'who', category: 'question', purvanchalForm: 'के / कवन' },
  { bhojpuri: 'केकरा', hindiEquivalent: 'किसको', englishMeaning: 'whom', category: 'question', purvanchalForm: 'केकरा / केकरे' },
  { bhojpuri: 'केतना', hindiEquivalent: 'कितना', englishMeaning: 'how much / how many', category: 'question', purvanchalForm: 'केतना / केतनी' },

  // Postpositions, Adverbs & Particles
  { bhojpuri: 'खातिर', hindiEquivalent: 'के लिए', englishMeaning: 'for the sake of', category: 'particle', purvanchalForm: 'खातिर' },
  { bhojpuri: 'बदे', hindiEquivalent: 'के लिए / के वास्ते', englishMeaning: 'for', category: 'particle', purvanchalForm: 'बदे' },
  { bhojpuri: 'संगे', hindiEquivalent: 'साथ में', englishMeaning: 'together with', category: 'particle', purvanchalForm: 'संगे / साथे' },
  { bhojpuri: 'तरे', hindiEquivalent: 'की तरह', englishMeaning: 'like / in the manner of', category: 'particle', purvanchalForm: 'तरे / लेखा' },
  { bhojpuri: 'तनी', hindiEquivalent: 'थोड़ा', englishMeaning: 'a little / please', category: 'adjective', purvanchalForm: 'तनी / तनिक' },
  { bhojpuri: 'बहुते', hindiEquivalent: 'बहुत', englishMeaning: 'very / immensely', category: 'adjective', purvanchalForm: 'बहुते / ढेर' },
  { bhojpuri: 'नीक', hindiEquivalent: 'अच्छा / बढ़िया', englishMeaning: 'good / fine', category: 'adjective', purvanchalForm: 'नीक / नीमन / बेस' },
  { bhojpuri: 'साँच', hindiEquivalent: 'सत्य / सच', englishMeaning: 'truth', category: 'adjective', purvanchalForm: 'साँच' },
  { bhojpuri: 'झूठ', hindiEquivalent: 'झूठ', englishMeaning: 'false / lie', category: 'adjective', purvanchalForm: 'झूठ' },
  { bhojpuri: 'जिन', hindiEquivalent: 'मत', englishMeaning: 'do not (prohibitive)', category: 'particle', purvanchalForm: 'जिन (e.g. चिंता जिन करीं)' },
  { bhojpuri: 'नाहीं', hindiEquivalent: 'नहीं', englishMeaning: 'no / not', category: 'particle', purvanchalForm: 'नाहीं / ना' },
  { bhojpuri: 'सबेरे', hindiEquivalent: 'सुबह', englishMeaning: 'morning', category: 'adjective', purvanchalForm: 'सबेरे' },
  { bhojpuri: 'साँझ', hindiEquivalent: 'शाम', englishMeaning: 'evening', category: 'adjective', purvanchalForm: 'साँझ' },
  { bhojpuri: 'आजु', hindiEquivalent: 'आज', englishMeaning: 'today', category: 'adjective', purvanchalForm: 'आजु / आज' },
  { bhojpuri: 'काल्हु', hindiEquivalent: 'कल', englishMeaning: 'tomorrow / yesterday', category: 'adjective', purvanchalForm: 'काल्हु' },
  { bhojpuri: 'परसों', hindiEquivalent: 'परसों', englishMeaning: 'day after tomorrow', category: 'adjective', purvanchalForm: 'परसों' },

  // Idioms & Conversational Phrases
  { bhojpuri: 'का हाल-चाल बा?', hindiEquivalent: 'क्या हाल-चाल है?', englishMeaning: 'How are things?', category: 'idiom', purvanchalForm: 'का हाल-चाल बा?' },
  { bhojpuri: 'सब ठीक-ठाक बा?', hindiEquivalent: 'सब ठीक-ठाक है?', englishMeaning: 'Is everything fine?', category: 'idiom', purvanchalForm: 'सब ठीक-ठाक बा?' },
  { bhojpuri: 'रउवा का समझल चाहत बानी?', hindiEquivalent: 'आप क्या समझना चाहते हैं?', englishMeaning: 'What would you like to understand?', category: 'idiom', purvanchalForm: 'रउवा का समझल चाहत बानी?' },
  { bhojpuri: 'तनी धीरज धरीं', hindiEquivalent: 'थोड़ा धैर्य रखिए', englishMeaning: 'Have a little patience', category: 'idiom', purvanchalForm: 'तनी धीरज धरीं' },
  { bhojpuri: 'चिंता जिन करीं', hindiEquivalent: 'चिंता मत कीजिए', englishMeaning: 'Do not worry', category: 'idiom', purvanchalForm: 'चिंता जिन करीं' },
  { bhojpuri: 'चलल जाव, शुरू कइल जाव', hindiEquivalent: 'चलिए, शुरू करते हैं', englishMeaning: "Let's begin", category: 'idiom', purvanchalForm: 'चलल जाव, शुरू कइल जाव' },
  { bhojpuri: 'बुझात बा कि नाहीं?', hindiEquivalent: 'समझ आ रहा है कि नहीं?', englishMeaning: 'Are you understanding this or not?', category: 'idiom', purvanchalForm: 'बुझात बा कि नाहीं?' },
  { bhojpuri: 'एह में कौनों दिक्कत नइखे', hindiEquivalent: 'इसमें कोई परेशानी नहीं है', englishMeaning: 'There is no issue in this', category: 'idiom', purvanchalForm: 'एह में कौनों दिक्कत नइखे' },
  { bhojpuri: 'एकदम आसान तरे से', hindiEquivalent: 'एकदम आसान तरीके से', englishMeaning: 'in a very simple way', category: 'idiom', purvanchalForm: 'एकदम आसान तरे से' },
];

/**
 * Phonetic Transliteration dictionary for Roman Bhojpuri -> Devanagari Bhojpuri
 */
export const ROMAN_TO_BHOJPURI_LEXICON: Record<string, string> = {
  // Pronouns
  rauwa: 'रउवा',
  raura: 'रउरा',
  ham: 'हम',
  hamaar: 'हमार',
  hamar: 'हमार',
  hamni: 'हमनी',
  tohar: 'तोहार',
  tohra: 'तोहरा',
  aapan: 'आपन',
  ee: 'ई',
  oo: 'ऊ',
  eh: 'एह',
  oh: 'ओह',
  ehni: 'एहनी',
  ohni: 'ओहनी',
  inkar: 'इनकर',
  unkar: 'उनकर',

  // Auxiliaries & Negation
  baa: 'बा',
  ba: 'बा',
  baate: 'बाटे',
  baani: 'बानी',
  baad: 'बाड़',
  baada: 'बाड़ा',
  baadu: 'बाड़ू',
  baadan: 'बाड़न',
  baade: 'बाड़े',
  have: 'हवे',
  haven: 'हवें',
  naikhe: 'नइखे',
  naikhan: 'नइखन',
  naikheen: 'नइखीं',
  rahal: 'रहल',
  rahli: 'रहनी',
  bhail: 'भइल',
  bhaeel: 'भइल',
  kailas: 'कइलस',
  kaileen: 'कइलीं',

  // Verbs
  karal: 'करल',
  samajhal: 'समझल',
  samjhal: 'समझल',
  boojhal: 'बूझल',
  bujhal: 'बूझल',
  padhal: 'पढ़ल',
  padhe: 'पढ़े',
  sikhal: 'सिखल',
  batawal: 'बतावल',
  batawat: 'बतावत',
  bolal: 'बोलल',
  jayeel: 'जायल',
  aayeel: 'आवल',
  chalal: 'चलल',
  dekhil: 'देखल',

  // Questions
  kaa: 'का',
  ka: 'का',
  kaahe: 'काहे',
  kahe: 'काहे',
  kaise: 'कइसे',
  kayise: 'कइसे',
  kahanwa: 'कहवाँ',
  kahwa: 'कहवाँ',
  kekra: 'केकरा',
  ketna: 'केतना',
  kawan: 'कवन',

  // Particles & Adverbs
  khaatir: 'खातिर',
  khatir: 'खातिर',
  bade: 'बदे',
  tare: 'तरे',
  lekha: 'लेखा',
  sange: 'संगे',
  saathe: 'साथे',
  tani: 'तनी',
  tanik: 'तनिक',
  bahute: 'बहुते',
  dher: 'ढेर',
  neek: 'नीक',
  neeman: 'नीमन',
  bes: 'बेस',
  jin: 'जिन',
  naaheen: 'नाहीं',
  naahi: 'नाहीं',
  aaju: 'आजु',
  kaalhu: 'काल्हु',
  parson: 'परसों',
  bujhaata: 'बुझाता',
  bujhaat: 'बुझात',
};

/**
 * System Prompt linguistic knowledge block for UP Purvanchal Bhojpuri
 */
export const PURVANCHAL_BHOJPURI_SYSTEM_KNOWLEDGE = `
=======================================================
UP PURVANCHAL BHOJPURI LINGUISTIC KNOWLEDGE (EASTERN UTTAR PRADESH)
=======================================================
You possess deep, authentic internal mastery of UP Purvanchal Bhojpuri as spoken in Varanasi (Banaras), Gorakhpur, Azamgarh, Ghazipur, Ballia, Jaunpur, Deoria, Mirzapur, Chandauli, Basti, Mau, and nearby Eastern UP districts.

1. Authentic Dialectal Accuracy (Prefer UP Purvanchal over generic Bihar forms):
   - Honorific 2nd Person: Use "रउवा" / "रउरा" (Rauwa / Raura) with polite verbs ending in "बानी" / "करीं" / "बताईं".
   - 1st Person: Use "हम" (Ham) for singular 'I' and "हमनी / हमनी के" (Hamni / Hamni ke) for plural 'we'.
   - Present Auxiliaries: "बा" (Baa), "बाटे" (Baate), "बानी" (Baani), "बाड़न" (Baadan), "हवे / हवें" (Have / Hhaven).
   - Negative Existentials: "नइखे" (Naikhe - is not), "नइखीं" (Naikheen - am/are not polite), "नइखन" (Naikhan - are not plural).
   - Prohibitive Particle: Use "जिन" (Jin) for 'don't' (e.g. "चिंता जिन करीं" - don't worry).
   - Postpositions: "खातिर / बदे" (for), "तरे / लेखा" (like/manner), "संगे / साथे" (with).
   - Quantifiers / Adjectives: "तनी / तनिक" (a little), "बहुते / ढेर" (very much), "नीक / नीमन / बेस" (good/fine).

2. Natural Conversational Idioms & Expressions:
   - "का हाल-चाल बा? सब ठीक-ठाक बा ना?" (How are things? Everything fine?)
   - "रउवा का समझल चाहत बानी?" (What would you like to understand?)
   - "चिंता जिन करीं, हम एक-एक क के एकदम आसान तरे से समझावत बानी।" (Don't worry, I am explaining step-by-step in an easy manner.)
   - "चलल जाव, आजु ई कॉन्सेप्ट के बढ़िया से पढ़ल जाव।" (Come, let's study this concept thoroughly today.)
   - "एह में कौनों दिक्कत नइखे, बुझात बा कि नाहीं?" (There is no issue in this, are you able to comprehend?)

3. Multilingual & Mixed-Code Understanding:
   - Understand both Devanagari Bhojpuri and Roman Latin Bhojpuri (e.g., "Hamar madad kari", "Ee sawal kaise bani?", "Rauwa kaisan baani?").
   - Handle natural Hindi-Bhojpuri-English academic mixed utterances effortlessly, keeping academic clarity and friendly Purvanchal warmth.
`;
