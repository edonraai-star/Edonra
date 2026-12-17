import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Mic, MicOff, AlertCircle } from 'lucide-react';
import { geminiVoiceEngine } from '../utils/geminiVoiceEngine';
import { getVoiceSettings } from '../utils/userSettingsService';
import { MessageAttachment } from '../types';
import { PremiumVoiceOrb, VoiceOrbState } from './PremiumVoiceOrb';

interface VoiceConversationOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onSendMessage: (text: string, attachment?: MessageAttachment) => Promise<string | undefined>;
  userId?: string | null;
  lastAssistantMessage?: string;
  isGenerating?: boolean;
}

export const VoiceConversationOverlay: React.FC<VoiceConversationOverlayProps> = ({
  isOpen,
  onClose,
  onSendMessage,
  userId,
  isGenerating = false,
}) => {
  const [conversationState, setConversationState] = useState<VoiceOrbState>('idle');
  const [audioLevel, setAudioLevel] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [micPermissionBlocked, setMicPermissionBlocked] = useState(false);

  // References for continuous hands-free session lifecycle
  const stateRef = useRef<VoiceOrbState>('idle');
  stateRef.current = conversationState;

  const isMutedRef = useRef<boolean>(false);
  isMutedRef.current = isMuted;

  const isSessionActiveRef = useRef(false);
  const recognitionRef = useRef<any>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Speech accumulation and VAD trackers
  const accumulatedSpeechRef = useRef<string>('');
  const interimSpeechRef = useRef<string>('');
  const isUserSpeakingRef = useRef<boolean>(false);
  const lastSpokenTimestampRef = useRef<number>(0);
  const silenceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const bargeInConfidenceRef = useRef<number>(0);

  // Update visualizer subscription for AI vocal playback
  useEffect(() => {
    const unsubscribeVisualizer = geminiVoiceEngine.subscribeVisualizer((freqData) => {
      if (stateRef.current === 'speaking') {
        let sum = 0;
        for (let i = 0; i < freqData.length; i++) {
          sum += freqData[i];
        }
        const avg = sum / (freqData.length || 1);
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
      }
    });

    const unsubscribeState = geminiVoiceEngine.subscribe((isPlaying) => {
      if (!isPlaying && stateRef.current === 'speaking' && isSessionActiveRef.current) {
        setAudioLevel(0);
        // Automatic immediate transition back to continuous listening
        setTimeout(() => {
          if (isSessionActiveRef.current) {
            resumeContinuousListening();
          }
        }, 150);
      }
    });

    return () => {
      unsubscribeVisualizer();
      unsubscribeState();
    };
  }, []);

  // Update thinking state when AI is generating in background
  useEffect(() => {
    if (isGenerating && conversationState !== 'thinking') {
      setConversationState('thinking');
    }
  }, [isGenerating, conversationState]);

  // Clean up all hardware streams and recognition
  const cleanupAllAudio = useCallback(() => {
    isSessionActiveRef.current = false;

    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
    }

    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      try {
        audioContextRef.current.close();
      } catch {}
      audioContextRef.current = null;
    }

    micAnalyserRef.current = null;
    geminiVoiceEngine.stop();
    setConversationState('idle');
    setAudioLevel(0);
    setIsMuted(false);
    setMicPermissionBlocked(false);
  }, []);

  // Toggle microphone mute/unmute without ending session
  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      isMutedRef.current = nextMuted;

      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = !nextMuted;
        });
      }

      if (nextMuted) {
        setAudioLevel(0);
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {}
        }
      } else if (isSessionActiveRef.current && stateRef.current === 'listening') {
        startContinuousSpeechRecognition();
      }

      return nextMuted;
    });
  }, []);

  // Microphone level analyzer and real-time Voice Activity Detection (VAD)
  const startMicVADLoop = (analyser: AnalyserNode) => {
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const checkAudioLevel = () => {
      if (!isSessionActiveRef.current) return;

      if (isMutedRef.current) {
        if (stateRef.current === 'listening') {
          setAudioLevel(0);
        }
        animFrameRef.current = requestAnimationFrame(checkAudioLevel);
        return;
      }

      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      const avg = sum / dataArray.length;
      const currentLevel = Math.min(100, Math.round((avg / 128) * 100));

      const currentState = stateRef.current;

      if (currentState === 'listening') {
        setAudioLevel(currentLevel);

        // Voice Activity Detection Threshold (~12%)
        if (currentLevel > 12) {
          isUserSpeakingRef.current = true;
          lastSpokenTimestampRef.current = Date.now();

          if (silenceTimeoutRef.current) {
            clearTimeout(silenceTimeoutRef.current);
            silenceTimeoutRef.current = null;
          }
        } else if (isUserSpeakingRef.current) {
          const silenceDuration = Date.now() - lastSpokenTimestampRef.current;

          // Natural conversational pause threshold: ~1500ms
          if (silenceDuration > 1500 && !silenceTimeoutRef.current) {
            silenceTimeoutRef.current = setTimeout(() => {
              if (stateRef.current === 'listening' && isSessionActiveRef.current) {
                commitUserSpeech();
              }
            }, 100);
          }
        }
      } else if (currentState === 'speaking') {
        // Real-Time Interruption / Barge-in Detection
        if (currentLevel > 24) {
          bargeInConfidenceRef.current += 1;
          if (bargeInConfidenceRef.current >= 4) {
            bargeInConfidenceRef.current = 0;
            geminiVoiceEngine.stop();
            resumeContinuousListening();
          }
        } else {
          bargeInConfidenceRef.current = Math.max(0, bargeInConfidenceRef.current - 1);
        }
      }

      animFrameRef.current = requestAnimationFrame(checkAudioLevel);
    };

    animFrameRef.current = requestAnimationFrame(checkAudioLevel);
  };

  // Commit and dispatch user speech internally to AI pipeline
  const commitUserSpeech = async () => {
    const textToProcess = (
      accumulatedSpeechRef.current ||
      interimSpeechRef.current ||
      ''
    ).trim();

    accumulatedSpeechRef.current = '';
    interimSpeechRef.current = '';
    isUserSpeakingRef.current = false;
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }

    if (!textToProcess || !isSessionActiveRef.current) {
      return;
    }

    setConversationState('thinking');
    setAudioLevel(0);
    geminiVoiceEngine.playProcessingChime();

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }

      const aiResponse = await onSendMessage(textToProcess);

      if (!isSessionActiveRef.current) return;

      if (aiResponse && aiResponse.trim()) {
        setConversationState('speaking');
        const settings = getVoiceSettings(userId);

        await geminiVoiceEngine.speakText(aiResponse, {
          voice: settings.geminiVoice,
          tone: settings.voiceTone,
          rate: settings.speechRate,
          onEnd: () => {
            if (isSessionActiveRef.current) {
              resumeContinuousListening();
            }
          },
          onError: () => {
            if (isSessionActiveRef.current) {
              resumeContinuousListening();
            }
          },
        });
      } else {
        resumeContinuousListening();
      }
    } catch (err) {
      console.warn('[EDONRA Voice AI] Query formulation error:', err);
      if (isSessionActiveRef.current) {
        resumeContinuousListening();
      }
    }
  };

  // Resume listening seamlessly without restarting audio hardware
  const resumeContinuousListening = () => {
    if (!isSessionActiveRef.current) return;

    geminiVoiceEngine.stop();
    setConversationState('listening');
    setAudioLevel(0);
    isUserSpeakingRef.current = false;
    accumulatedSpeechRef.current = '';
    interimSpeechRef.current = '';
    lastSpokenTimestampRef.current = Date.now();

    if (!isMutedRef.current) {
      startContinuousSpeechRecognition();
    }
  };

  // Continuous Speech Recognition Engine with automatic re-arm
  const startContinuousSpeechRecognition = () => {
    if (!isSessionActiveRef.current || isMutedRef.current) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) return;

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onresult = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.stop();
        } catch {}
      }

      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;

      const settings = getVoiceSettings(userId);
      if (settings.language === 'hi-IN') {
        recognition.lang = 'hi-IN';
      } else if (settings.language === 'en-US') {
        recognition.lang = 'en-US';
      } else {
        recognition.lang = 'en-IN';
      }

      recognition.onstart = () => {
        if (isSessionActiveRef.current && stateRef.current !== 'speaking' && stateRef.current !== 'thinking') {
          setConversationState('listening');
        }
      };

      recognition.onresult = (event: any) => {
        if (isMutedRef.current) return;

        let interim = '';
        let final = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            final += res[0].transcript + ' ';
          } else {
            interim += res[0].transcript;
          }
        }

        if (final) {
          accumulatedSpeechRef.current = (accumulatedSpeechRef.current + ' ' + final).trim();
          isUserSpeakingRef.current = true;
          lastSpokenTimestampRef.current = Date.now();
        }

        interimSpeechRef.current = interim;
        if (interim) {
          isUserSpeakingRef.current = true;
          lastSpokenTimestampRef.current = Date.now();
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicPermissionBlocked(true);
          return;
        }
        if (event.error === 'no-speech' || event.error === 'network') {
          if (isSessionActiveRef.current && stateRef.current === 'listening' && !isMutedRef.current) {
            setTimeout(() => {
              if (isSessionActiveRef.current && stateRef.current === 'listening' && !isMutedRef.current) {
                try {
                  recognition.start();
                } catch {}
              }
            }, 250);
          }
        }
      };

      recognition.onend = () => {
        if (isSessionActiveRef.current && stateRef.current === 'listening' && !isMutedRef.current) {
          const pending = (accumulatedSpeechRef.current || interimSpeechRef.current || '').trim();
          if (pending && isUserSpeakingRef.current) {
            commitUserSpeech();
          } else {
            setTimeout(() => {
              if (isSessionActiveRef.current && stateRef.current === 'listening' && !isMutedRef.current) {
                try {
                  recognition.start();
                } catch {}
              }
            }, 100);
          }
        }
      };

      recognition.start();
    } catch (e) {
      console.warn('[EDONRA SpeechRecognition start error]:', e);
    }
  };

  // Launch Continuous Hands-Free Voice Session
  const initVoiceSession = async () => {
    isSessionActiveRef.current = true;
    setMicPermissionBlocked(false);
    setConversationState('listening');
    geminiVoiceEngine.playActivationChime();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      mediaStreamRef.current = stream;

      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtxClass();
      audioContextRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);
      micAnalyserRef.current = analyser;

      startMicVADLoop(analyser);
      startContinuousSpeechRecognition();
    } catch (err: any) {
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setMicPermissionBlocked(true);
      } else {
        startContinuousSpeechRecognition();
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      initVoiceSession();
    } else {
      cleanupAllAudio();
    }

    return () => {
      cleanupAllAudio();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      id="edonra-continuous-voice-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-950/95 backdrop-blur-3xl text-white select-none animate-in fade-in duration-300 px-6 py-8"
    >
      {/* 1. Minimal Top Branding */}
      <header className="w-full max-w-md flex items-center justify-between z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-sm shadow-indigo-500 animate-pulse" />
          <span className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
            EDONRA Voice
          </span>
        </div>

        <button
          type="button"
          id="btn-voice-quick-close"
          onClick={onClose}
          className="p-2 rounded-full bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition active:scale-95 cursor-pointer"
          title="Close Voice Mode"
          aria-label="Close Voice Mode"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* 2. Premium Central Voice Orb */}
      <main className="flex-1 w-full max-w-md flex flex-col items-center justify-center relative my-auto">
        <div
          className={`absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl transition-all duration-700 pointer-events-none ${
            conversationState === 'listening'
              ? 'bg-emerald-500/20 scale-125'
              : conversationState === 'thinking'
              ? 'bg-indigo-600/25 scale-110'
              : conversationState === 'speaking'
              ? 'bg-rose-500/25 scale-130'
              : 'bg-indigo-500/15 scale-100'
          }`}
        />

        <PremiumVoiceOrb
          state={conversationState}
          audioLevel={audioLevel}
          size={270}
          onClick={() => {
            if (conversationState === 'speaking') {
              geminiVoiceEngine.stop();
              resumeContinuousListening();
            }
          }}
        />

        {micPermissionBlocked && (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-950/60 px-4 py-2.5 text-xs text-rose-200 shadow-lg">
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
            <span>Microphone access is blocked in browser permissions.</span>
            <button
              type="button"
              onClick={initVoiceSession}
              className="ml-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 transition cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </main>

      {/* 3. Minimal Bottom Mute & End Session Controls */}
      <footer className="w-full max-w-md flex items-center justify-center gap-3 z-10">
        <button
          type="button"
          id="btn-mute-voice-mic"
          onClick={handleToggleMute}
          className={`flex items-center justify-center gap-2 px-5 py-3 rounded-full border text-xs font-semibold shadow-lg transition-all duration-200 active:scale-95 cursor-pointer ${
            isMuted
              ? 'bg-amber-600/90 border-amber-500 text-white'
              : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white'
          }`}
          title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
          aria-label={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
        >
          {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span>{isMuted ? 'Unmute' : 'Mute'}</span>
        </button>

        <button
          type="button"
          id="btn-end-voice-session"
          onClick={onClose}
          className="group flex items-center justify-center gap-2.5 px-7 py-3 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white text-xs font-semibold shadow-lg shadow-black/40 transition-all duration-200 active:scale-95 cursor-pointer"
          title="End Voice Session"
          aria-label="End Voice Session"
        >
          <X className="w-4 h-4 text-slate-400 group-hover:text-rose-400 transition-colors" />
          <span>End Session</span>
        </button>
      </footer>
    </div>
  );
};
