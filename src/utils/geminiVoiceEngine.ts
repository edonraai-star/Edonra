import { GeminiVoiceName, VoiceSettings, getVoiceSettings } from './userSettingsService';
import { normalizeTextForHindiSpeech, detectLanguageContext } from './hindiPronunciationPipeline';

export interface NaturalVoiceOption {
  id: GeminiVoiceName;
  name: string;
  gender: 'female' | 'male';
  toneDescription: string;
  recommendedFor: string;
  avatarColor: string;
  category: 'Female' | 'Male' | 'Friendly' | 'Academic' | 'Energetic' | 'Deep';
}

export const GEMINI_VOICES: NaturalVoiceOption[] = [
  {
    id: 'Aoede',
    name: 'Aoede',
    gender: 'female',
    category: 'Friendly',
    toneDescription: 'Warm, natural, engaging & articulate',
    recommendedFor: 'Everyday study partner & bilingual Hinglish conversations (Default)',
    avatarColor: 'from-pink-500 to-rose-500',
  },
  {
    id: 'Kore',
    name: 'Kore',
    gender: 'female',
    category: 'Academic',
    toneDescription: 'Calm, soothing, patient & clear',
    recommendedFor: 'Deep focus, complex concept explanations & revision',
    avatarColor: 'from-purple-500 to-indigo-500',
  },
  {
    id: 'Puck',
    name: 'Puck',
    gender: 'male',
    category: 'Energetic',
    toneDescription: 'Energetic, upbeat, conversational & sharp',
    recommendedFor: 'Quick doubt clearing, quiz sessions & motivation',
    avatarColor: 'from-amber-500 to-orange-500',
  },
  {
    id: 'Charon',
    name: 'Charon',
    gender: 'male',
    category: 'Deep',
    toneDescription: 'Deep, resonant, calm & authoritative',
    recommendedFor: 'Detailed theory, academic analysis & deep recall',
    avatarColor: 'from-blue-600 to-cyan-600',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    gender: 'male',
    category: 'Academic',
    toneDescription: 'Clear, dynamic, confident & focused',
    recommendedFor: 'Problem-solving, step-by-step math & physics',
    avatarColor: 'from-emerald-500 to-teal-600',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    gender: 'female',
    category: 'Friendly',
    toneDescription: 'Gentle, light, reassuring & friendly',
    recommendedFor: 'Beginner explanations & supportive study check-ins',
    avatarColor: 'from-violet-500 to-fuchsia-500',
  },
  {
    id: 'Leda',
    name: 'Leda',
    gender: 'female',
    category: 'Academic',
    toneDescription: 'Bright, educational, articulate & precise',
    recommendedFor: 'Structured syllabus reviews & textbook explanations',
    avatarColor: 'from-teal-500 to-cyan-500',
  },
  {
    id: 'Callirrhoe',
    name: 'Callirrhoe',
    gender: 'female',
    category: 'Friendly',
    toneDescription: 'Melodic, storytelling, expressive & warm',
    recommendedFor: 'Intuitive analogies, history & conceptual stories',
    avatarColor: 'from-rose-400 to-amber-500',
  },
  {
    id: 'Europa',
    name: 'Europa',
    gender: 'female',
    category: 'Academic',
    toneDescription: 'Professional, elegant, crisp & balanced',
    recommendedFor: 'Formal exam strategies & polished answers',
    avatarColor: 'from-sky-500 to-indigo-600',
  },
  {
    id: 'Io',
    name: 'Io',
    gender: 'female',
    category: 'Energetic',
    toneDescription: 'Vibrant, fast-paced, cheerful & lively',
    recommendedFor: 'Rapid-fire recall, active flashcard practice',
    avatarColor: 'from-fuchsia-500 to-pink-500',
  },
  {
    id: 'Orus',
    name: 'Orus',
    gender: 'male',
    category: 'Deep',
    toneDescription: 'Smooth, steady, thoughtful & grounded',
    recommendedFor: 'Logical breakdowns & step-by-step chemistry',
    avatarColor: 'from-indigo-600 to-slate-700',
  },
  {
    id: 'Arcas',
    name: 'Arcas',
    gender: 'male',
    category: 'Friendly',
    toneDescription: 'Friendly tutor, approachable & encouraging',
    recommendedFor: 'Daily homework help & general Q&A',
    avatarColor: 'from-cyan-600 to-blue-500',
  },
];

/**
 * Normalizes text for speech synthesis using the comprehensive Hindi Pronunciation Pipeline
 */
export function prepareSpokenText(text: string): string {
  return normalizeTextForHindiSpeech(text);
}

const VOICE_FALLBACK_PROFILES: Record<
  GeminiVoiceName,
  { gender: 'female' | 'male'; pitch: number; rate: number; voicePreferenceKeywords: string[] }
> = {
  Aoede: { gender: 'female', pitch: 1.02, rate: 1.0, voicePreferenceKeywords: ['female', 'samantha', 'neerja', 'veena', 'zira', 'karen'] },
  Kore: { gender: 'female', pitch: 0.95, rate: 0.96, voicePreferenceKeywords: ['female', 'calm', 'serena', 'susan', 'victoria'] },
  Puck: { gender: 'male', pitch: 1.08, rate: 1.06, voicePreferenceKeywords: ['male', 'rishi', 'alex', 'george', 'david'] },
  Charon: { gender: 'male', pitch: 0.84, rate: 0.94, voicePreferenceKeywords: ['male', 'deep', 'daniel', 'mark', 'ravi', 'guy'] },
  Fenrir: { gender: 'male', pitch: 0.95, rate: 1.02, voicePreferenceKeywords: ['male', 'ravi', 'rishi', 'david', 'alex'] },
  Zephyr: { gender: 'female', pitch: 1.06, rate: 0.95, voicePreferenceKeywords: ['female', 'moira', 'tessa', 'fiona', 'samantha'] },
  Leda: { gender: 'female', pitch: 1.0, rate: 1.02, voicePreferenceKeywords: ['female', 'victoria', 'karen', 'neerja', 'veena'] },
  Callirrhoe: { gender: 'female', pitch: 1.04, rate: 0.98, voicePreferenceKeywords: ['female', 'samantha', 'zira', 'veena'] },
  Europa: { gender: 'female', pitch: 0.98, rate: 1.0, voicePreferenceKeywords: ['female', 'susan', 'karen', 'victoria'] },
  Io: { gender: 'female', pitch: 1.12, rate: 1.08, voicePreferenceKeywords: ['female', 'cheerful', 'tessa', 'samantha'] },
  Orus: { gender: 'male', pitch: 0.88, rate: 0.96, voicePreferenceKeywords: ['male', 'mark', 'daniel', 'george'] },
  Arcas: { gender: 'male', pitch: 1.0, rate: 1.0, voicePreferenceKeywords: ['male', 'rishi', 'ravi', 'alex', 'david'] },
};

type VoiceStateListener = (isPlaying: boolean, activeVoice?: string) => void;
type VisualizerListener = (frequencyData: Uint8Array) => void;

class GeminiVoiceEngine {
  private audioContext: AudioContext | null = null;
  private currentSourceNode: AudioBufferSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private isPlaying = false;
  private activeVoice: string | null = null;
  private stateListeners: Set<VoiceStateListener> = new Set();
  private visualizerListeners: Set<VisualizerListener> = new Set();
  private animationFrameId: number | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private audioBufferCache = new Map<string, AudioBuffer>();
  private currentAbortController: AbortController | null = null;

  constructor() {
    // Lazy AudioContext initialization on first user interaction
  }

  private getAudioContext(): AudioContext {
    if (!this.audioContext || this.audioContext.state === 'closed') {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioContextClass();
    }
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {});
    }
    return this.audioContext;
  }

  /**
   * Synthesizes a slim, clean, soft, modern, premium AI assistant activation chime (~75ms)
   */
  public playActivationChime(): void {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'sine';
      // Smooth, subtle musical pitch glide (D5 to A5)
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880.0, now + 0.065);

      // Clean, soft envelope: gentle 8ms attack and soft exponential release
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(0.038, now + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.08);
    } catch {
      // Audio context might require initial gesture on mobile
    }
  }

  /**
   * Synthesizes a gentle subtle processing blip when user stops speaking
   */
  public playProcessingChime(): void {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(550, now + 0.05);

      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(0.025, now + 0.008);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.065);
    } catch {}
  }

  public subscribe(listener: VoiceStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.isPlaying, this.activeVoice || undefined);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeVisualizer(listener: VisualizerListener): () => void {
    this.visualizerListeners.add(listener);
    return () => {
      this.visualizerListeners.delete(listener);
    };
  }

  private notifyState(isPlaying: boolean, voice?: string) {
    this.isPlaying = isPlaying;
    this.activeVoice = isPlaying ? voice || null : null;
    this.stateListeners.forEach((fn) => fn(isPlaying, this.activeVoice || undefined));
  }

  private startVisualizerLoop() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    const updateVisualizer = () => {
      if (!this.isPlaying || !this.analyserNode) {
        return;
      }
      const dataArray = new Uint8Array(this.analyserNode.frequencyBinCount);
      this.analyserNode.getByteFrequencyData(dataArray);
      this.visualizerListeners.forEach((fn) => fn(dataArray));
      this.animationFrameId = requestAnimationFrame(updateVisualizer);
    };

    updateVisualizer();
  }

  /**
   * Decodes base64 16-bit little-endian PCM audio (24000Hz, 1 channel) into an AudioBuffer
   */
  private decodePcmToAudioBuffer(base64Data: string, sampleRate = 24000): AudioBuffer {
    const ctx = this.getAudioContext();
    const binaryString = atob(base64Data);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const int16Array = new Int16Array(bytes.buffer);
    const numSamples = int16Array.length;
    const audioBuffer = ctx.createBuffer(1, numSamples, sampleRate);
    const channelData = audioBuffer.getChannelData(0);

    for (let i = 0; i < numSamples; i++) {
      channelData[i] = int16Array[i] / 32768.0;
    }

    return audioBuffer;
  }

  /**
   * Synthesizes and speaks text using Gemini's natural AI voice.
   * Seamlessly falls back to browser speech synthesis if server is unavailable.
   */
  public async speakText(
    text: string,
    options?: {
      voice?: GeminiVoiceName;
      tone?: 'natural' | 'encouraging' | 'explanatory';
      rate?: number;
      onEnd?: () => void;
      onError?: (err: any) => void;
    }
  ): Promise<void> {
    this.stop();

    if (!text || !text.trim()) {
      options?.onEnd?.();
      return;
    }

    const currentSettings = getVoiceSettings();
    const selectedVoice = options?.voice || currentSettings.geminiVoice || 'Aoede';
    const selectedTone = options?.tone || currentSettings.voiceTone || 'natural';
    const spokenText = prepareSpokenText(text);

    const cacheKey = `${selectedVoice}:${selectedTone}:${spokenText.slice(0, 300)}`;

    try {
      this.notifyState(true, selectedVoice);

      // Check client-side AudioBuffer cache for instant low-latency replay
      if (this.audioBufferCache.has(cacheKey)) {
        const cachedBuffer = this.audioBufferCache.get(cacheKey)!;
        this.playDecodedAudio(cachedBuffer, options);
        return;
      }

      // Abort any previous pending synthesis
      if (this.currentAbortController) {
        this.currentAbortController.abort();
      }
      this.currentAbortController = new AbortController();
      const signal = this.currentAbortController.signal;

      const res = await fetch('/api/voice/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: spokenText,
          voice: selectedVoice,
          tone: selectedTone,
        }),
        signal,
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        if (errorData.fallbackToBrowser || res.status === 429 || res.status >= 500) {
          console.warn('[EDONRA Voice] Backend voice unavailable, using natural browser speech fallback.');
          this.fallbackSpeakBrowser(spokenText, { ...options, targetVoice: selectedVoice });
          return;
        }
        throw new Error(errorData.error || `Voice synthesis failed with status ${res.status}`);
      }

      const data = await res.json();
      if (!data.audio) {
        throw new Error('No audio returned from voice synthesis.');
      }

      const audioBuffer = this.decodePcmToAudioBuffer(data.audio, data.sampleRate || 24000);
      if (this.audioBufferCache.size < 50) {
        this.audioBufferCache.set(cacheKey, audioBuffer);
      }

      this.playDecodedAudio(audioBuffer, options);
    } catch (err: any) {
      console.warn('[EDONRA Voice Engine] Error playing Gemini voice, trying fallback:', err);
      this.fallbackSpeakBrowser(spokenText, { ...options, targetVoice: selectedVoice });
    }
  }

  private playDecodedAudio(
    audioBuffer: AudioBuffer,
    options?: {
      rate?: number;
      onEnd?: () => void;
      onError?: (err: any) => void;
    }
  ) {
    const ctx = this.getAudioContext();
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    if (options?.rate) {
      source.playbackRate.value = options.rate;
    }

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.8;

    source.connect(analyser);
    analyser.connect(ctx.destination);

    this.currentSourceNode = source;
    this.analyserNode = analyser;

    source.onended = () => {
      this.currentSourceNode = null;
      this.analyserNode = null;
      this.notifyState(false);
      options?.onEnd?.();
    };

    source.start(0);
    this.startVisualizerLoop();
  }

  /**
   * Plays a preview of a Gemini voice
   */
  public async playVoicePreview(
    voice: GeminiVoiceName,
    language: 'hinglish' | 'hindi' | 'english' = 'hinglish',
    onEnd?: () => void
  ): Promise<void> {
    this.stop();
    this.notifyState(true, voice);

    try {
      const res = await fetch('/api/voice/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice, language }),
      });

      if (!res.ok) {
        throw new Error('Voice preview failed');
      }

      const data = await res.json();
      if (!data.audio) throw new Error('No audio returned for preview');

      const audioBuffer = this.decodePcmToAudioBuffer(data.audio, data.sampleRate || 24000);
      this.playDecodedAudio(audioBuffer, { onEnd });
    } catch (err) {
      console.error('[EDONRA Voice Engine] Preview failed, using fallback:', err);
      const sampleText =
        language === 'hindi'
          ? 'नमस्ते! मैं एडोनरा हूँ, आपका एआई स्टडी साथी। आइए आज कुछ नया सीखते हैं।'
          : language === 'english'
          ? 'Hello! I am Edonra, your intelligent AI study companion. What would you like to master today?'
          : 'Hello! Main Edonra hoon, aapka personal AI study companion. Aaj kya seekhna chahenge?';
      this.fallbackSpeakBrowser(sampleText, { onEnd, targetVoice: voice });
    }
  }

  /**
   * Fallback using Web Speech API with gender and personality voice matching
   */
  private fallbackSpeakBrowser(
    text: string,
    options?: {
      rate?: number;
      targetVoice?: GeminiVoiceName;
      onEnd?: () => void;
      onError?: (err: any) => void;
    }
  ) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.notifyState(false);
      options?.onError?.(new Error('Speech not supported'));
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const clean = prepareSpokenText(text);

      const utterance = new SpeechSynthesisUtterance(clean);
      this.currentUtterance = utterance;

      const voices = window.speechSynthesis.getVoices();
      const langContext = detectLanguageContext(clean);
      const targetLang = (langContext === 'hindi' || langContext === 'hinglish') ? 'hi-IN' : 'en-IN';
      utterance.lang = targetLang;
      const voiceProfile = options?.targetVoice ? VOICE_FALLBACK_PROFILES[options.targetVoice] : null;

      let matchedVoice: SpeechSynthesisVoice | undefined;

      if (voiceProfile && voices.length > 0) {
        const isMale = voiceProfile.gender === 'male';
        // 1. First try language + gender match
        const langVoices = voices.filter(
          (v) => v.lang.toLowerCase() === targetLang.toLowerCase() || v.lang.startsWith(targetLang.slice(0, 2))
        );

        if (langVoices.length > 0) {
          const genderKeywords = isMale
            ? ['male', 'guy', 'david', 'ravi', 'rishi', 'alex', 'george', 'daniel']
            : ['female', 'girl', 'neerja', 'veena', 'samantha', 'zira', 'karen', 'victoria', 'susan'];

          matchedVoice = langVoices.find((v) => {
            const nameLower = v.name.toLowerCase();
            return genderKeywords.some((kw) => nameLower.includes(kw));
          }) || langVoices[0];
        }

        // 2. If no lang match, try name preference
        if (!matchedVoice) {
          matchedVoice = voices.find((v) => {
            const nameLower = v.name.toLowerCase();
            return voiceProfile.voicePreferenceKeywords.some((kw) => nameLower.includes(kw));
          });
        }
      }

      if (!matchedVoice && voices.length > 0) {
        matchedVoice =
          voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
          voices.find((v) => v.lang.startsWith(targetLang.slice(0, 2))) ||
          voices[0];
      }

      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      // Distinct pitch and rate
      utterance.pitch = voiceProfile?.pitch ?? 1.0;
      utterance.rate = options?.rate || voiceProfile?.rate || 1.0;

      utterance.onstart = () => {
        this.notifyState(true, options?.targetVoice || 'Browser Voice');
      };

      utterance.onend = () => {
        this.currentUtterance = null;
        this.notifyState(false);
        options?.onEnd?.();
      };

      utterance.onerror = (e) => {
        this.currentUtterance = null;
        this.notifyState(false);
        options?.onError?.(e);
      };

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      this.notifyState(false);
      options?.onError?.(err);
    }
  }

  /**
   * Immediately stops any currently playing speech (Instant Interruption)
   */
  public stop(): void {
    if (this.currentAbortController) {
      try {
        this.currentAbortController.abort();
      } catch {}
      this.currentAbortController = null;
    }

    if (this.currentSourceNode) {
      try {
        this.currentSourceNode.stop();
        this.currentSourceNode.disconnect();
      } catch {
        // ignore
      }
      this.currentSourceNode = null;
    }

    if (this.analyserNode) {
      try {
        this.analyserNode.disconnect();
      } catch {
        // ignore
      }
      this.analyserNode = null;
    }

    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    this.currentUtterance = null;
    this.notifyState(false);
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getActiveVoice(): string | null {
    return this.activeVoice;
  }
}

export const geminiVoiceEngine = new GeminiVoiceEngine();
