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
  speechRate: number; // 0.75 to 1.5
  speechPitch: number; // 0.8 to 1.2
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

export const AVAILABLE_AI_MODELS: AIModelConfig[] = [
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google Gemini',
    badge: 'Recommended • Pro Reasoning',
    description: 'Fast, deep reasoning for complex STEM, coding, documents & multilingual study.',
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
    description: 'High-speed lightweight model for rapid Q&A, quick definitions & daily revision.',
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
    description: 'Automatically routes across latest production Flash endpoints for maximum uptime.',
    timeoutMs: 25000,
    supportsSearch: true,
    supportsMultimodal: true,
    status: 'available',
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
  preferredModel: 'gemini-3.8-flash',
  defaultResponseMode: 'normal',
  explanationStyle: 'step_by_step',
  languagePreference: 'auto',
  latexEnabled: true,
  webSearchEnabled: true,
  codeHighlighting: true,
  sendOnEnter: true,
  fontSize: 'md',
};

const VOICE_SETTINGS_KEY = 'edonra_voice_settings_v1';
const CHAT_SETTINGS_KEY = 'edonra_chat_settings_v1';

export const VOICE_SETTINGS_CHANGE_EVENT = 'edonra_voice_settings_change';
export const CHAT_SETTINGS_CHANGE_EVENT = 'edonra_chat_settings_change';

export function getVoiceSettings(userId?: string | null): VoiceSettings {
  try {
    const key = userId ? `${VOICE_SETTINGS_KEY}_${userId}` : VOICE_SETTINGS_KEY;
    const raw = localStorage.getItem(key) || localStorage.getItem(VOICE_SETTINGS_KEY);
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
    const raw = localStorage.getItem(key) || localStorage.getItem(CHAT_SETTINGS_KEY);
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
