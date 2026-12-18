import { AIModelConfig, AIModelId, AIResponseMode } from '../types';

export type GeminiVoiceName =
  | 'Aoede'
  | 'Kore'
  | 'Puck'
  | 'Charon'
  | 'Fenrir'
  | 'Zephyr'
  | 'Leda'
  | 'Callirrhoe'
  | 'Europa'
  | 'Io'
  | 'Orus'
  | 'Arcas';

export interface VoiceSettings {
  voiceEnabled: boolean;
  autoPlayResponse: boolean;
  continuousConversation: boolean;
  geminiVoice: GeminiVoiceName;
  voiceTone: 'natural' | 'encouraging' | 'explanatory';
  language: 'auto' | 'hi-IN' | 'en-IN' | 'en-US' | 'hinglish';
  speechRate: number;
  speechPitch: number;
  selectedVoiceURI: string;
}

export interface ChatSettings {
  preferredModel: AIModelId;
  defaultResponseMode: AIResponseMode;
  explanationStyle: 'step_by_step' | 'detailed' | 'concise' | 'beginner';
  languagePreference: 'auto' | 'hinglish' | 'english' | 'hindi';
  latexEnabled: boolean;
  webSearchEnabled: boolean;
  codeHighlighting: boolean;
  sendOnEnter: boolean;
  fontSize: 'sm' | 'md' | 'lg';
}

export type AppThemeMode = 'dark' | 'light';

export const AVAILABLE_AI_MODELS: AIModelConfig[] = [
  {
    id: 'gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    provider: 'Google Gemini',
    badge: 'Default · Deep Reasoning',
    description: 'Flagship LUNA Z engine for reasoning, code, multimodal docs, Hindi & Bhojpuri.',
    timeoutMs: 25000,
    supportsSearch: true,
    supportsMultimodal: true,
    status: 'available',
  },
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google Gemini',
    badge: 'Fast Reasoning',
    description: 'High-speed STEM, coding, documents & multilingual assistant.',
    timeoutMs: 25000,
    supportsSearch: true,
    supportsMultimodal: true,
    status: 'available',
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash Lite',
    provider: 'Google Gemini',
    badge: 'Ultra-Low Latency',
    description: 'Lightweight model for instant Q&A and daily study.',
    timeoutMs: 20000,
    supportsSearch: true,
    supportsMultimodal: true,
    status: 'available',
  },
  {
    id: 'gemini-flash-latest',
    name: 'Gemini Flash Auto-Router',
    provider: 'Google Gemini',
    badge: 'Auto-Fallback',
    description: 'Automatically routes across latest production Flash models.',
    timeoutMs: 25000,
    supportsSearch: true,
    supportsMultimodal: true,
    status: 'available',
  },
  {
    id: 'openai:gpt-4o-mini',
    name: 'OpenAI GPT-4o mini',
    provider: 'OpenAI',
    badge: 'Connected Key',
    description: 'Runs via your encrypted OpenAI API key with Gemini fallback.',
    timeoutMs: 25000,
    supportsSearch: false,
    supportsMultimodal: false,
    status: 'available',
    requiresPluginId: 'openai_api',
  },
  {
    id: 'anthropic:claude-3-5-sonnet-latest',
    name: 'Claude 3.5 Sonnet',
    provider: 'Anthropic',
    badge: 'Connected Key',
    description: 'Runs via your encrypted Anthropic API key with Gemini fallback.',
    timeoutMs: 25000,
    supportsSearch: false,
    supportsMultimodal: false,
    status: 'available',
    requiresPluginId: 'anthropic_api',
  },
  {
    id: 'perplexity:sonar',
    name: 'Perplexity Sonar',
    provider: 'Perplexity',
    badge: 'Live Web Citations',
    description: 'Real-time search-grounded answers with citations via your Perplexity key.',
    timeoutMs: 25000,
    supportsSearch: true,
    supportsMultimodal: false,
    status: 'available',
    requiresPluginId: 'perplexity_api',
  },
  {
    id: 'deepseek:deepseek-chat',
    name: 'DeepSeek Chat',
    provider: 'DeepSeek',
    badge: 'Connected Key',
    description: 'Coding & technical reasoning via your encrypted DeepSeek API key.',
    timeoutMs: 25000,
    supportsSearch: false,
    supportsMultimodal: false,
    status: 'available',
    requiresPluginId: 'deepseek_api',
  },
  {
    id: 'grok:grok-2-latest',
    name: 'xAI Grok 2',
    provider: 'Grok',
    badge: 'Connected Key',
    description: 'Conversational reasoning via your encrypted xAI API key.',
    timeoutMs: 25000,
    supportsSearch: false,
    supportsMultimodal: false,
    status: 'available',
    requiresPluginId: 'grok_api',
  },
  {
    id: 'groq:llama-3.3-70b-versatile',
    name: 'Groq Llama 3.3 70B',
    provider: 'Groq',
    badge: 'Free API Tier',
    description: 'Fast open-model inference via your encrypted Groq API key.',
    timeoutMs: 20000,
    supportsSearch: false,
    supportsMultimodal: false,
    status: 'available',
    requiresPluginId: 'groq_api',
  },
];

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  voiceEnabled: true,
  autoPlayResponse: false,
  continuousConversation: true,
  geminiVoice: 'Aoede',
  voiceTone: 'natural',
  language: 'auto',
  speechRate: 1.0,
  speechPitch: 1.0,
  selectedVoiceURI: '',
};

export const DEFAULT_CHAT_SETTINGS: ChatSettings = {
  preferredModel: 'gemini-4-hydrogen',
  defaultResponseMode: 'normal',
  explanationStyle: 'step_by_step',
  languagePreference: 'auto',
  latexEnabled: true,
  webSearchEnabled: true,
  codeHighlighting: true,
  sendOnEnter: true,
  fontSize: 'md',
};

const VOICE_SETTINGS_KEY = 'lunaz_voice_settings_v1';
const LEGACY_VOICE_SETTINGS_KEY = 'edonra_voice_settings_v1';

const CHAT_SETTINGS_KEY = 'lunaz_chat_settings_v1';
const LEGACY_CHAT_SETTINGS_KEY = 'edonra_chat_settings_v1';

const APP_THEME_KEY = 'lunaz_theme_v1';

export const VOICE_SETTINGS_CHANGE_EVENT = 'lunaz_voice_settings_change';
export const CHAT_SETTINGS_CHANGE_EVENT = 'lunaz_chat_settings_change';
export const THEME_CHANGE_EVENT = 'lunaz_theme_change';

export function getAppTheme(): AppThemeMode {
  try {
    const saved = localStorage.getItem(APP_THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return 'dark'; // Default futuristic neon dark mode matching LUNA Z
  } catch {
    return 'dark';
  }
}

export function applyAppThemeClass(mode: AppThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function saveAppTheme(mode: AppThemeMode): void {
  try {
    localStorage.setItem(APP_THEME_KEY, mode);
    applyAppThemeClass(mode);
    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: mode }));
  } catch {
    // Ignore storage errors
  }
}

export function getVoiceSettings(userId?: string | null): VoiceSettings {
  try {
    const key = userId ? `${VOICE_SETTINGS_KEY}_${userId}` : VOICE_SETTINGS_KEY;
    const legacyKey = userId ? `${LEGACY_VOICE_SETTINGS_KEY}_${userId}` : LEGACY_VOICE_SETTINGS_KEY;
    const raw =
      localStorage.getItem(key) ||
      localStorage.getItem(VOICE_SETTINGS_KEY) ||
      localStorage.getItem(legacyKey) ||
      localStorage.getItem(LEGACY_VOICE_SETTINGS_KEY);
    if (!raw) return DEFAULT_VOICE_SETTINGS;
    return { ...DEFAULT_VOICE_SETTINGS, ...JSON.parse(raw) };
  } catch (e) {
    console.error('Failed to load voice settings:', e);
    return DEFAULT_VOICE_SETTINGS;
  }
}

export function saveVoiceSettings(settings: VoiceSettings, userId?: string | null): void {
  try {
    const key = userId ? `${VOICE_SETTINGS_KEY}_${userId}` : VOICE_SETTINGS_KEY;
    localStorage.setItem(key, JSON.stringify(settings));
    localStorage.setItem(VOICE_SETTINGS_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent(VOICE_SETTINGS_CHANGE_EVENT, { detail: settings }));
  } catch (e) {
    console.error('Failed to save voice settings:', e);
  }
}

export function getChatSettings(userId?: string | null): ChatSettings {
  try {
    const key = userId ? `${CHAT_SETTINGS_KEY}_${userId}` : CHAT_SETTINGS_KEY;
    const legacyKey = userId ? `${LEGACY_CHAT_SETTINGS_KEY}_${userId}` : LEGACY_CHAT_SETTINGS_KEY;
    const raw =
      localStorage.getItem(key) ||
      localStorage.getItem(CHAT_SETTINGS_KEY) ||
      localStorage.getItem(legacyKey) ||
      localStorage.getItem(LEGACY_CHAT_SETTINGS_KEY);
    if (!raw) return DEFAULT_CHAT_SETTINGS;
    return { ...DEFAULT_CHAT_SETTINGS, ...JSON.parse(raw) };
  } catch (e) {
    console.error('Failed to load chat settings:', e);
    return DEFAULT_CHAT_SETTINGS;
  }
}

export function saveChatSettings(settings: ChatSettings, userId?: string | null): void {
  try {
    const key = userId ? `${CHAT_SETTINGS_KEY}_${userId}` : CHAT_SETTINGS_KEY;
    localStorage.setItem(key, JSON.stringify(settings));
    localStorage.setItem(CHAT_SETTINGS_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent(CHAT_SETTINGS_CHANGE_EVENT, { detail: settings }));
  } catch (e) {
    console.error('Failed to save chat settings:', e);
  }
}
