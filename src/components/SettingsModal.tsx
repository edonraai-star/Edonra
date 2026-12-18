import React, { useState, useEffect, useMemo } from "react";
import { LunaZLogo } from "./AidoLogo";
import {
  X,
  User,
  Brain,
  Mic,
  MessageSquare,
  Info,
  ChevronRight,
  Shield,
  Volume2,
  Sliders,
  Sparkles,
  Check,
  CheckCircle2,
  Trash2,
  Plus,
  AlertCircle,
  Play,
  Square,
  Search,
  Languages,
  Code,
  Globe,
  CornerDownLeft,
  Type,
  ListOrdered,
  Pencil,
  Cpu,
  Sun,
  Moon,
  Smartphone,
} from "lucide-react";
import { MemoryItem, AuthUser, MemoryCategory, AIModelId, AIResponseMode } from "../types";
import {
  getSavedMemories,
  addMemory,
  updateMemory,
  deleteMemory,
  clearAllMemories,
  isMemoryEnabled,
  setMemoryEnabledStatus,
  subscribeUserMemories,
  getCategoryMetadata,
  MEMORY_CHANGE_EVENT,
} from "../utils/memoryUtils";
import { performGoogleSignIn, logoutUser } from "../utils/authService";
import {
  getVoiceSettings,
  saveVoiceSettings,
  getChatSettings,
  saveChatSettings,
  VoiceSettings,
  ChatSettings,
  GeminiVoiceName,
  AVAILABLE_AI_MODELS,
  AppThemeMode,
} from "../utils/userSettingsService";
import {
  geminiVoiceEngine,
  GEMINI_VOICES,
  NaturalVoiceOption,
} from "../utils/geminiVoiceEngine";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: AuthUser | null;
  onOpenAccount?: () => void;
  embedded?: boolean;
  theme?: AppThemeMode;
  onToggleTheme?: () => void;
  onInstallApp?: () => void;
  isInstallable?: boolean;
}

type SettingsSection =
  | "overview"
  | "profile"
  | "memory"
  | "voice"
  | "chat"
  | "about";

export const SettingsModal: React.FC<SettingsModalProps> = React.memo(
  ({
    isOpen,
    onClose,
    user,
    embedded = false,
    theme = "dark",
    onToggleTheme,
    onInstallApp,
    isInstallable = false,
  }) => {
    const [currentSection, setCurrentSection] =
      useState<SettingsSection>("overview");

    // UI state for customizability
    const [userName, setUserName] = useState(user?.name || "LUNA Z User");
    const [userEmail, setUserEmail] = useState(user?.email || "");
    const [userOccupation, setUserOccupation] = useState("Creator / Learner");

    useEffect(() => {
      if (user) {
        setUserName(user.name || "LUNA Z User");
        setUserEmail(user.email || "");
      }
    }, [user]);

    // Persistent Memory State with user isolation
    const [memoryEnabled, setMemoryEnabled] = useState<boolean>(() => isMemoryEnabled(user?.id));
    const [memories, setMemories] = useState<MemoryItem[]>(() => getSavedMemories(user?.id));
    const [newFactText, setNewFactText] = useState("");
    const [newFactCategory, setNewFactCategory] = useState<MemoryCategory>("weak_subject");
    const [memoryFilterCategory, setMemoryFilterCategory] = useState<string>("all");
    const [memorySearchQuery, setMemorySearchQuery] = useState<string>("");
    const [memoryActionFeedback, setMemoryActionFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
    const [confirmClearAll, setConfirmClearAll] = useState(false);
    const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
    const [editingMemoryText, setEditingMemoryText] = useState<string>("");
    const [editingMemoryCategory, setEditingMemoryCategory] = useState<MemoryCategory>("general");

    // Voice Settings State
    const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() => getVoiceSettings(user?.id));
    const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [isPlayingTestVoice, setIsPlayingTestVoice] = useState(false);
    const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
    const [voiceCategoryFilter, setVoiceCategoryFilter] = useState<string>("All");

    // Chat Settings State
    const [chatSettings, setChatSettings] = useState<ChatSettings>(() => getChatSettings(user?.id));
    const [chatFeedbackMessage, setChatFeedbackMessage] = useState<string | null>(null);

    // Load available voices from SpeechSynthesis
    useEffect(() => {
      const loadVoices = () => {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          const v = window.speechSynthesis.getVoices();
          if (v && v.length > 0) {
            setAvailableVoices(v);
          }
        }
      };

      loadVoices();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
      return () => {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.onvoiceschanged = null;
        }
      };
    }, []);

    // Sync memories & settings whenever modal opens or active user changes
    useEffect(() => {
      const activeUid = user?.id || null;
      setMemories(getSavedMemories(activeUid));
      setMemoryEnabled(isMemoryEnabled(activeUid));
      setVoiceSettings(getVoiceSettings(activeUid));
      setChatSettings(getChatSettings(activeUid));

      if (activeUid) {
        const unsubscribe = subscribeUserMemories(activeUid, (remoteMemories) => {
          setMemories(remoteMemories);
        });
        return () => {
          unsubscribe();
        };
      } else {
        const handleLocalChange = () => {
          setMemories(getSavedMemories(null));
          setMemoryEnabled(isMemoryEnabled(null));
        };
        window.addEventListener(MEMORY_CHANGE_EVENT, handleLocalChange);
        return () => {
          window.removeEventListener(MEMORY_CHANGE_EVENT, handleLocalChange);
        };
      }
    }, [isOpen, user?.id]);

    const handleToggleMemory = (enabled: boolean) => {
      setMemoryEnabled(enabled);
      setMemoryEnabledStatus(enabled, user?.id);
      setMemoryActionFeedback({
        type: "success",
        message: enabled ? "Memory turned ON: LUNA Z will remember key context" : "Memory turned OFF",
      });
      setTimeout(() => setMemoryActionFeedback(null), 3000);
    };

    const handleAddManualMemory = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newFactText.trim()) return;

      const res = addMemory(newFactText, newFactCategory, user?.id);
      if (res.success) {
        setNewFactText("");
        setMemoryActionFeedback({ type: "success", message: "Memory saved to LUNA Z!" });
        setMemories(getSavedMemories(user?.id));
        setTimeout(() => setMemoryActionFeedback(null), 3000);
      } else {
        setMemoryActionFeedback({ type: "error", message: res.reason || "Failed to add memory." });
        setTimeout(() => setMemoryActionFeedback(null), 4500);
      }
    };

    const handleDeleteMemory = (id: string) => {
      deleteMemory(id, user?.id);
      if (editingMemoryId === id) {
        setEditingMemoryId(null);
      }
      setMemories(getSavedMemories(user?.id));
      setMemoryActionFeedback({ type: "success", message: "Memory removed." });
      setTimeout(() => setMemoryActionFeedback(null), 2500);
    };

    const handleStartEditMemory = (mem: MemoryItem) => {
      setEditingMemoryId(mem.id);
      setEditingMemoryText(mem.information || mem.text || "");
      setEditingMemoryCategory(mem.category);
    };

    const handleSaveEditMemory = (id: string) => {
      if (!editingMemoryText.trim()) return;
      const res = updateMemory(id, editingMemoryText, editingMemoryCategory, user?.id);
      if (res.success) {
        setEditingMemoryId(null);
        setMemories(getSavedMemories(user?.id));
        setMemoryActionFeedback({ type: "success", message: "Memory updated!" });
        setTimeout(() => setMemoryActionFeedback(null), 2500);
      } else {
        setMemoryActionFeedback({ type: "error", message: res.reason || "Could not update memory." });
        setTimeout(() => setMemoryActionFeedback(null), 3500);
      }
    };

    const handleClearAllMemories = () => {
      clearAllMemories(user?.id);
      setMemories([]);
      setConfirmClearAll(false);
      setMemoryActionFeedback({ type: "success", message: "All memories cleared." });
      setTimeout(() => setMemoryActionFeedback(null), 3000);
    };

    // Filtered memories list
    const filteredMemories = useMemo(() => {
      return memories.filter((m) => {
        const text = (m.information || m.text || "").toLowerCase();
        const matchesSearch = !memorySearchQuery.trim() || text.includes(memorySearchQuery.toLowerCase());
        
        if (!matchesSearch) return false;
        if (memoryFilterCategory === "all") return true;
        if (memoryFilterCategory === "study") {
          return [
            "weak_subject",
            "strong_subject",
            "weak_topic",
            "studying_topic",
            "completed_topic",
            "revision_topic",
          ].includes(m.category);
        }
        if (memoryFilterCategory === "profile") {
          return ["student_profile", "academic_goal", "name"].includes(m.category);
        }
        if (memoryFilterCategory === "preference") {
          return ["study_preference", "learning_style", "communication", "preference"].includes(m.category);
        }
        return m.category === memoryFilterCategory;
      });
    }, [memories, memoryFilterCategory, memorySearchQuery]);

    // Voice Setting handlers
    const updateVoiceSettings = (updates: Partial<VoiceSettings>) => {
      const updated = { ...voiceSettings, ...updates };
      setVoiceSettings(updated);
      saveVoiceSettings(updated, user?.id);
    };

    const handleTestVoice = async () => {
      if (isPlayingTestVoice || playingVoiceId) {
        geminiVoiceEngine.stop();
        setIsPlayingTestVoice(false);
        setPlayingVoiceId(null);
        return;
      }

      setIsPlayingTestVoice(true);
      setPlayingVoiceId(voiceSettings.geminiVoice || "Aoede");
      const lang =
        voiceSettings.language === "hi-IN"
          ? "hindi"
          : voiceSettings.language === "en-US"
          ? "english"
          : "hinglish";

      await geminiVoiceEngine.playVoicePreview(voiceSettings.geminiVoice, lang, () => {
        setIsPlayingTestVoice(false);
        setPlayingVoiceId(null);
      });
    };

    const handlePreviewVoice = async (e: React.MouseEvent, voiceId: GeminiVoiceName) => {
      e.stopPropagation();
      if (playingVoiceId === voiceId) {
        geminiVoiceEngine.stop();
        setPlayingVoiceId(null);
        setIsPlayingTestVoice(false);
        return;
      }

      setIsPlayingTestVoice(false);
      setPlayingVoiceId(voiceId);
      const lang =
        voiceSettings.language === "hi-IN"
          ? "hindi"
          : voiceSettings.language === "en-US"
          ? "english"
          : "hinglish";

      await geminiVoiceEngine.playVoicePreview(voiceId, lang, () => {
        setPlayingVoiceId(null);
      });
    };

    // Chat Setting handlers
    const updateChatSettings = (updates: Partial<ChatSettings>) => {
      const updated = { ...chatSettings, ...updates };
      setChatSettings(updated);
      saveChatSettings(updated, user?.id);
      setChatFeedbackMessage("Chat preferences saved");
      setTimeout(() => setChatFeedbackMessage(null), 2500);
    };

    if (!isOpen) return null;

    const handleClose = () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlayingTestVoice(false);
      setCurrentSection("overview");
      onClose();
    };

    const innerContent = (
      <div
        id="lunaz-settings-modal"
        className={
          embedded
            ? "mx-auto flex w-full max-w-3xl flex-col rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden"
            : "relative z-10 flex h-full w-full flex-col bg-slate-50 dark:bg-slate-900 shadow-2xl sm:h-[90vh] sm:max-h-[740px] sm:max-w-2xl sm:rounded-3xl sm:border sm:border-slate-200 dark:sm:border-slate-800 animate-fadeIn overflow-hidden"
        }
        role={embedded ? undefined : "dialog"}
        aria-modal={embedded ? undefined : "true"}
        aria-labelledby="settings-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 sm:px-6 select-none shrink-0">
          <div className="flex items-center gap-2.5">
            {currentSection !== "overview" ? (
              <button
                type="button"
                id="btn-settings-back"
                onClick={() => {
                  if (typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                  setIsPlayingTestVoice(false);
                  setCurrentSection("overview");
                }}
                className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-800 transition active:scale-95 touch-manipulation cursor-pointer"
              >
                <span>&larr; Settings</span>
              </button>
            ) : (
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
                  <Sliders className="h-4 w-4" />
                </div>
                <div>
                  <h2
                    id="settings-modal-title"
                    className="text-base font-bold text-slate-900 dark:text-white leading-tight"
                  >
                    Settings
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Models, voice, memory, appearance, and account controls
                  </p>
                </div>
              </div>
            )}
          </div>

          {!embedded && (
            <button
              type="button"
              id="btn-close-settings"
              onClick={handleClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition touch-manipulation active:scale-95 cursor-pointer"
              aria-label="Close Settings"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 overscroll-contain bg-slate-50/70 dark:bg-slate-950/50">
          {/* OVERVIEW / MENU LIST (ONE CARD PER FEATURE) */}
          {currentSection === "overview" && (
            <div className="space-y-3">
              {/* Theme & App Quick Controls */}
              {(onToggleTheme || (onInstallApp && isInstallable)) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {onToggleTheme && (
                    <button
                      type="button"
                      onClick={onToggleTheme}
                      className="flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs transition hover:border-sky-300 dark:hover:border-sky-700 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
                          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            Appearance
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {theme === "dark" ? "Dark Mode Active" : "Light Mode Active"}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Switch
                      </span>
                    </button>
                  )}

                  {onInstallApp && isInstallable && (
                    <button
                      type="button"
                      onClick={onInstallApp}
                      className="flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs transition hover:border-sky-300 dark:hover:border-sky-700 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                          <Smartphone className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            Install LUNA Z App
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Android & Desktop PWA
                          </div>
                        </div>
                      </div>
                      <span className="rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                        Install
                      </span>
                    </button>
                  )}
                </div>
              )}
                {/* 1. Profile Card */}
                <div
                  id="settings-card-profile"
                  onClick={() => setCurrentSection("profile")}
                  className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-indigo-200 hover:bg-indigo-50/30 cursor-pointer touch-manipulation active:scale-99"
                >
                  <div className="flex items-center gap-3.5">
                    {user?.picture ? (
                      <img
                        src={user.picture}
                        alt={userName}
                        className="h-11 w-11 rounded-2xl object-cover ring-2 ring-indigo-500/20 shadow-xs"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white font-bold text-base shadow-xs">
                        {userName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          {userName}
                        </h3>
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> {user ? "Google Account" : "Guest Mode"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {userEmail || "Manage name, level, and account status"}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400" />
                </div>

                {/* 2. SINGLE Memory Card (Merged) */}
                <div
                  id="settings-card-memory"
                  onClick={() => setCurrentSection("memory")}
                  className="flex items-center justify-between rounded-2xl border border-purple-200/80 bg-white p-4 shadow-xs transition hover:border-purple-300 hover:bg-purple-50/30 cursor-pointer touch-manipulation active:scale-99"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-100 text-purple-700 shadow-xs">
                      <Brain className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          Memory
                        </h3>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          memoryEnabled
                            ? "bg-purple-100 text-purple-700"
                            : "bg-slate-100 text-slate-500"
                        }`}>
                          {memoryEnabled ? `ON (${memories.length} saved)` : "OFF"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Personalized study facts, weak subjects, and learning preferences
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400" />
                </div>

                {/* 3. Voice Settings Card */}
                <div
                  id="settings-card-voice"
                  onClick={() => setCurrentSection("voice")}
                  className="flex items-center justify-between rounded-2xl border border-rose-200/80 bg-white p-4 shadow-xs transition hover:border-rose-300 hover:bg-rose-50/30 cursor-pointer touch-manipulation active:scale-99"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-700 shadow-xs">
                      <Volume2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          Voice
                        </h3>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          voiceSettings.voiceEnabled
                            ? "bg-rose-100 text-rose-700"
                            : "bg-slate-100 text-slate-500"
                        }`}>
                          {voiceSettings.voiceEnabled ? `${voiceSettings.speechRate}x speed` : "Disabled"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Speech synthesis, Hindi/English voices, playback speed, and pitch
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400" />
                </div>

                {/* 4. Chat Settings Card */}
                <div
                  id="settings-card-chat"
                  onClick={() => setCurrentSection("chat")}
                  className="flex items-center justify-between rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-xs transition hover:border-indigo-300 hover:bg-indigo-50/30 cursor-pointer touch-manipulation active:scale-99"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 shadow-xs">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          Chat
                        </h3>
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 capitalize">
                          {chatSettings.explanationStyle.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Explanation style, language, LaTeX formulas, and search grounding
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400" />
                </div>

                {/* 5. About LUNA Z Card */}
                <div
                  id="settings-card-about"
                  onClick={() => setCurrentSection("about")}
                  className="flex items-center justify-between rounded-2xl border border-amber-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs transition hover:border-amber-300 cursor-pointer touch-manipulation active:scale-99"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shadow-xs">
                      <Info className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          About LUNA Z
                        </h3>
                        <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                          v3.0
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Multilingual AI Assistant &amp; Integrations Platform
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400" />
                </div>
              </div>
            )}

            {/* SECTION 1: PROFILE */}
            {currentSection === "profile" && (
              <div className="space-y-4 animate-fadeIn">
                <div className="flex items-center gap-3 border-b border-slate-200/80 pb-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Profile Settings
                    </h3>
                    <p className="text-xs text-slate-500">
                      Manage your student name and account details
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Student Name
                    </label>
                    <input
                      type="text"
                      id="profile-name-input"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      id="profile-email-input"
                      value={userEmail}
                      onChange={(e) => setUserEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Academic Level / Target Exam
                    </label>
                    <input
                      type="text"
                      id="profile-role-input"
                      value={userOccupation}
                      onChange={(e) => setUserOccupation(e.target.value)}
                      placeholder="e.g. Class 12 CBSE, JEE Main Aspirant, NEET-UG"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-slate-800">
                        Google Account Status
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {user ? `Connected as ${user.email}` : "Using guest session"}
                      </div>
                    </div>
                    {user ? (
                      <button
                        type="button"
                        onClick={() => logoutUser()}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                      >
                        Sign Out
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => performGoogleSignIn()}
                        className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 transition cursor-pointer"
                      >
                        Sign in with Google
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 2: LUNA Z MEMORY (COMPLETE SINGLE VIEW) */}
            {currentSection === "memory" && (
              <div className="space-y-4 animate-fadeIn">
                {/* Section Header */}
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                      <Brain className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          LUNA Z Memory
                        </h3>
                        <span className="rounded-md bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                          Active ({memories.length})
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Remembers weak subjects, target exams, and study preferences across conversations
                      </p>
                    </div>
                  </div>
                </div>

                {/* Feedback Notification */}
                {memoryActionFeedback && (
                  <div
                    className={`flex items-center gap-2 rounded-xl p-3 text-xs font-medium transition-all ${
                      memoryActionFeedback.type === "success"
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-rose-50 text-rose-800 border border-rose-200"
                    }`}
                  >
                    {memoryActionFeedback.type === "success" ? (
                      <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                    )}
                    <span>{memoryActionFeedback.message}</span>
                  </div>
                )}

                {/* Master Enable / Disable Toggle */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          Memory: {memoryEnabled ? "ON" : "OFF"}
                        </span>
                        <span className={`inline-block h-2 w-2 rounded-full ${memoryEnabled ? "bg-emerald-500" : "bg-slate-300"}`} />
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        LUNA Z remembers useful study and workflow preferences to personalize responses.
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={memoryEnabled}
                        onChange={(e) => handleToggleMemory(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                    </label>
                  </div>
                </div>

                {/* Add New Memory Manually */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                      <Plus className="h-3.5 w-3.5 text-purple-600" />
                      <span>Add Study Memory Fact</span>
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      Or tell LUNA Z &quot;Physics mujhe tough lagti hai&quot; in chat
                    </span>
                  </div>

                  <form onSubmit={handleAddManualMemory} className="space-y-2.5">
                    <div className="flex flex-col gap-2">
                      <input
                        type="text"
                        value={newFactText}
                        onChange={(e) => setNewFactText(e.target.value)}
                        placeholder="e.g. Weak subject: Physics (Ray Optics) or Prefers Hinglish analogies"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:border-purple-500 focus:bg-white focus:outline-none"
                      />
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          value={newFactCategory}
                          onChange={(e) =>
                            setNewFactCategory(
                              e.target.value as MemoryCategory
                            )
                          }
                          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-purple-500 focus:bg-white focus:outline-none shrink-0"
                        >
                          <option value="weak_subject">⚠️ Weak Subject (Physics, Chemistry, Maths...)</option>
                          <option value="strong_subject">🌟 Strong Subject / Mastered</option>
                          <option value="weak_topic">❓ Weak Topic / Chapter</option>
                          <option value="studying_topic">📖 Currently Studying Topic</option>
                          <option value="completed_topic">✅ Completed Topic</option>
                          <option value="revision_topic">🔄 Needs Revision</option>
                          <option value="student_profile">🎓 Student Profile (Class / Board)</option>
                          <option value="academic_goal">🎯 Academic Goal / Target Exam</option>
                          <option value="study_preference">💡 Study & Explanation Preference (Hinglish, analogies)</option>
                          <option value="learning_preference">🧠 Learning Preference</option>
                          <option value="personal_preference">👤 Personal Preference</option>
                          <option value="study_progress">📈 Study Progress</option>
                          <option value="ongoing_project">🚀 Ongoing Project / Assignment</option>
                          <option value="frequent_instruction">📌 Frequent Instruction</option>
                          <option value="general">📝 General Study Fact</option>
                        </select>
                        <button
                          type="submit"
                          disabled={!newFactText.trim()}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-purple-700 transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0 touch-manipulation active:scale-95 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Save Memory</span>
                        </button>
                      </div>
                    </div>
                  </form>
                </div>

                {/* Stored Memories List with Search & Category Filter */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-800">
                        Saved Memories ({memories.length})
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Used to naturally tailor study explanations, difficulty, and advice
                      </p>
                    </div>

                    {memories.length > 0 && !confirmClearAll && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(true)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 transition active:scale-95 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Clear All</span>
                      </button>
                    )}

                    {confirmClearAll && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleClearAllMemories}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 transition active:scale-95 shadow-2xs cursor-pointer"
                        >
                          Confirm Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearAll(false)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Filter Pills & Search */}
                  {memories.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
                        {[
                          { id: "all", label: "All" },
                          { id: "study", label: "Study Memory" },
                          { id: "profile", label: "Profile & Goals" },
                          { id: "preference", label: "Preferences" },
                        ].map((filter) => (
                          <button
                            key={filter.id}
                            type="button"
                            onClick={() => setMemoryFilterCategory(filter.id)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                              memoryFilterCategory === filter.id
                                ? "bg-purple-600 text-white font-semibold shadow-2xs"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                            }`}
                          >
                            {filter.label}
                          </button>
                        ))}
                      </div>

                      {/* Search Bar */}
                      <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={memorySearchQuery}
                          onChange={(e) => setMemorySearchQuery(e.target.value)}
                          placeholder="Search saved memories..."
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-700 focus:border-purple-500 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {memories.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-6 text-center text-slate-400">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-purple-50 text-purple-400 mb-2">
                        <Brain className="h-5 w-5" />
                      </div>
                      <p className="text-xs font-medium text-slate-600">
                        No saved study memories yet
                      </p>
                      <p className="text-[11px] text-slate-400 max-w-xs mt-1">
                        Tell LUNA Z &quot;Physics mujhe tough lagti hai&quot; or add facts above so LUNA Z can personalize your roadmap.
                      </p>
                    </div>
                  ) : filteredMemories.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400">
                      No memories matched your filter/search.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {filteredMemories.map((mem) => {
                        const meta = getCategoryMetadata(mem.category);
                        const isEditingThis = editingMemoryId === mem.id;

                        return (
                          <div
                            key={mem.id}
                            className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs transition hover:border-slate-200 hover:bg-slate-50"
                          >
                            {isEditingThis ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={editingMemoryText}
                                  onChange={(e) => setEditingMemoryText(e.target.value)}
                                  className="w-full rounded-lg border border-purple-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-purple-500 focus:outline-none"
                                  autoFocus
                                />
                                <div className="flex items-center justify-between gap-2">
                                  <select
                                    value={editingMemoryCategory}
                                    onChange={(e) => setEditingMemoryCategory(e.target.value as MemoryCategory)}
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
                                  >
                                    <option value="weak_subject">Weak Subject</option>
                                    <option value="strong_subject">Strong Subject</option>
                                    <option value="weak_topic">Weak Topic</option>
                                    <option value="studying_topic">Studying Topic</option>
                                    <option value="completed_topic">Completed Topic</option>
                                    <option value="revision_topic">Needs Revision</option>
                                    <option value="student_profile">Student Profile</option>
                                    <option value="academic_goal">Academic Goal</option>
                                    <option value="study_preference">Study Preference</option>
                                    <option value="learning_preference">Learning Preference</option>
                                    <option value="personal_preference">Personal Preference</option>
                                    <option value="study_progress">Study Progress</option>
                                    <option value="ongoing_project">Ongoing Project</option>
                                    <option value="frequent_instruction">Frequent Instruction</option>
                                    <option value="general">General</option>
                                  </select>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleSaveEditMemory(mem.id)}
                                      className="rounded-lg bg-purple-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-purple-700 transition cursor-pointer"
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingMemoryId(null)}
                                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span
                                      className={`inline-block rounded-md border px-1.5 py-0.2 text-[10px] font-semibold uppercase tracking-wider ${meta.badgeClass}`}
                                    >
                                      {meta.label}
                                    </span>
                                    {mem.autoDetected && (
                                      <span className="rounded-md bg-indigo-50 px-1.5 py-0.2 text-[9px] font-semibold text-indigo-600 border border-indigo-100">
                                        Auto-Learned
                                      </span>
                                    )}
                                    <span className="text-[10px] text-slate-400">
                                      {new Date(mem.updatedAt || mem.createdAt).toLocaleDateString(
                                        undefined,
                                        {
                                          month: "short",
                                          day: "numeric",
                                        }
                                      )}
                                    </span>
                                  </div>
                                  <p className="text-slate-800 font-medium break-words leading-relaxed">
                                    {mem.information || mem.text}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditMemory(mem)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-purple-50 hover:text-purple-600 transition touch-manipulation active:scale-90 cursor-pointer"
                                    title="Edit memory"
                                    aria-label="Edit this memory"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMemory(mem.id)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition touch-manipulation active:scale-90 cursor-pointer"
                                    title="Delete memory"
                                    aria-label="Delete this memory"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Privacy & Non-Sensitive Data Assurance */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-100/70 p-3.5 shadow-2xs">
                  <div className="flex items-start gap-2.5">
                    <Shield className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-slate-600 leading-relaxed">
                      <span className="font-semibold text-slate-800">
                        Privacy & Safety Guarantee:
                      </span>{" "}
                      LUNA Z never stores passwords, credentials, private tokens, or payment details. All saved memories are strictly isolated to your account, fully inspectable, and can be edited or deleted anytime.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 3: VOICE SETTINGS (GEMINI AI NATURAL VOICES) */}
            {currentSection === "voice" && (
              <div className="space-y-4 animate-fadeIn">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                      <Volume2 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          Conversational Voice AI
                        </h3>
                        <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Gemini 24kHz HD
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Human-like, expressive multilingual voice supporting Hindi, English, and natural Hinglish
                      </p>
                    </div>
                  </div>
                </div>

                {/* Natural Gemini AI Voices Selection */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-800">
                        Choose LUNA Z&apos;s Voice Character (12 Voices)
                      </h4>
                      <span className="text-[11px] font-medium text-indigo-600">
                        Active: {voiceSettings.geminiVoice || "Aoede"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Select an expressive, natural voice character tailored for studying, concepts & friendly dialogue
                    </p>

                    {/* Filter Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto py-2 scrollbar-none">
                      {["All", "Friendly", "Academic", "Energetic", "Deep", "female", "male"].map((cat) => {
                        const isCatActive = voiceCategoryFilter === cat;
                        const label = cat === "female" ? "Female" : cat === "male" ? "Male" : cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setVoiceCategoryFilter(cat)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                              isCatActive
                                ? "bg-rose-600 text-white shadow-2xs"
                                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                    {GEMINI_VOICES.filter((voice) => {
                      if (voiceCategoryFilter === "All") return true;
                      if (voiceCategoryFilter === "female" || voiceCategoryFilter === "male") {
                        return voice.gender === voiceCategoryFilter;
                      }
                      return voice.category === voiceCategoryFilter;
                    }).map((voice) => {
                      const isSelected = voiceSettings.geminiVoice === voice.id;
                      const isVoicePlaying = playingVoiceId === voice.id;
                      return (
                        <div
                          key={voice.id}
                          onClick={() => updateVoiceSettings({ geminiVoice: voice.id })}
                          className={`flex items-start justify-between p-3 rounded-xl border transition cursor-pointer select-none relative ${
                            isSelected
                              ? "border-rose-500 bg-rose-50/50 shadow-2xs ring-2 ring-rose-500/20"
                              : "border-slate-200 bg-slate-50 hover:bg-slate-100/70 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <div
                              className={`w-3.5 h-3.5 rounded-full bg-linear-to-r ${voice.avatarColor} shrink-0 mt-0.5`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-slate-900">{voice.name}</span>
                                <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-slate-200/80 text-slate-600 capitalize">
                                  {voice.gender}
                                </span>
                                <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-600 border border-indigo-100">
                                  {voice.category}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 font-medium line-clamp-1 mt-0.5">
                                {voice.toneDescription}
                              </p>
                              <p className="text-[10px] text-slate-400 line-clamp-1">
                                {voice.recommendedFor}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 ml-2">
                            <button
                              type="button"
                              onClick={(e) => handlePreviewVoice(e, voice.id)}
                              className={`p-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                                isVoicePlaying
                                  ? "bg-rose-600 text-white animate-pulse"
                                  : "bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-600 border border-slate-200"
                              }`}
                              title={isVoicePlaying ? "Stop preview" : `Preview ${voice.name}'s voice`}
                              aria-label={`Preview ${voice.name}'s voice`}
                            >
                              {isVoicePlaying ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                            </button>

                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xs">
                                <Check className="w-3 h-3" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Hands-Free Continuous Conversation Loop */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800">
                          Continuous Hands-Free Conversation Mode
                        </span>
                        <span className="rounded-md bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700">
                          Smart Loop
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Automatically resumes listening when LUNA Z finishes speaking so you can have an uninterrupted dialogue
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={voiceSettings.continuousConversation}
                        onChange={(e) => updateVoiceSettings({ continuousConversation: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>
                </div>

                {/* Auto-read toggle */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        Auto-Read AI Answers
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Automatically speak out answers when LUNA Z completes a response in text chat
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={voiceSettings.autoPlayResponse}
                        onChange={(e) => updateVoiceSettings({ autoPlayResponse: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
                    </label>
                  </div>
                </div>

                {/* Voice Tone Preference */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Speaking Style & Tone
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: "natural", label: "Natural & Fluent", desc: "Balanced cadence" },
                        { id: "encouraging", label: "Encouraging", desc: "Warm & cheerful" },
                        { id: "explanatory", label: "Explanatory", desc: "Clear & patient" },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateVoiceSettings({ voiceTone: item.id as any })}
                          className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                            (voiceSettings.voiceTone || "natural") === item.id
                              ? "border-rose-500 bg-rose-50/70 text-rose-950 font-semibold shadow-2xs"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100/70"
                          }`}
                        >
                          <span className="text-xs font-semibold">{item.label}</span>
                          <span className="text-[10px] text-slate-500">{item.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Language Selection & Hindi/Hinglish/English support */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      Voice Language Mode
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Choose conversation language or let LUNA Z adapt to whatever language you speak
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {[
                        { id: "auto", label: "Auto Adaptive", desc: "Detects style" },
                        { id: "hinglish", label: "Hinglish (Mixed)", desc: "Hindi + English" },
                        { id: "hi-IN", label: "Hindi (हिन्दी)", desc: "Clear Hindi" },
                        { id: "en-IN", label: "English (India)", desc: "Indian English" },
                        { id: "en-US", label: "English (US)", desc: "Global" },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateVoiceSettings({ language: item.id as any })}
                          className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                            voiceSettings.language === item.id
                              ? "border-rose-500 bg-rose-50/70 text-rose-950 font-semibold shadow-2xs"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100/70"
                          }`}
                        >
                          <span className="text-xs font-semibold">{item.label}</span>
                          <span className="text-[10px] text-slate-500">{item.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Speech Speed Controls */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-800">
                        Speech Rate (Speed): {voiceSettings.speechRate || 1.0}x
                      </label>
                      <span className="text-[11px] font-medium text-slate-500">
                        {(voiceSettings.speechRate || 1.0) <= 0.85 ? "Slow" : (voiceSettings.speechRate || 1.0) >= 1.2 ? "Fast" : "Normal"}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.75"
                      max="1.5"
                      step="0.05"
                      value={voiceSettings.speechRate || 1.0}
                      onChange={(e) => updateVoiceSettings({ speechRate: parseFloat(e.target.value) })}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                      <span>0.75x (Slow)</span>
                      <span>1.0x (Normal)</span>
                      <span>1.25x</span>
                      <span>1.5x (Fast)</span>
                    </div>
                  </div>
                </div>

                {/* Interactive Test Voice Audio Button */}
                <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50/70 to-pink-50/70 p-4 shadow-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-rose-950">
                      Preview Voice Audio ({voiceSettings.geminiVoice || "Aoede"})
                    </div>
                    <div className="text-[11px] text-rose-800/80 mt-0.5">
                      Hear live speech synthesis in Hinglish & Hindi
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleTestVoice}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition active:scale-95 cursor-pointer shrink-0 ${
                      isPlayingTestVoice
                        ? "bg-rose-600 text-white hover:bg-rose-700 animate-pulse"
                        : "bg-white text-rose-700 border border-rose-200 hover:bg-rose-50"
                    }`}
                  >
                    {isPlayingTestVoice ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Test Voice</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* SECTION 4: CHAT SETTINGS (RESTORED CONTROLS) */}
            {currentSection === "chat" && (
              <div className="space-y-4 animate-fadeIn">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Chat & Study Preferences
                      </h3>
                      <p className="text-xs text-slate-500">
                        Tailor explanation depth, language tone, LaTeX math, and study tools
                      </p>
                    </div>
                  </div>
                </div>

                {chatFeedbackMessage && (
                  <div className="flex items-center gap-2 rounded-xl bg-indigo-50 border border-indigo-200 p-2.5 text-xs font-medium text-indigo-800">
                    <Check className="h-4 w-4 text-indigo-600 shrink-0" />
                    <span>{chatFeedbackMessage}</span>
                  </div>
                )}

                {/* 0. Configurable AI Model Selection */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Cpu className="h-3.5 w-3.5 text-indigo-600" />
                      <span>Primary AI Reasoning Model</span>
                    </label>
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      Auto-Fallback Active
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Choose the default intelligence engine for reasoning, problem-solving, and coding
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {AVAILABLE_AI_MODELS.map((model) => {
                      const isSelected = (chatSettings.preferredModel || "gemini-4-hydrogen") === model.id;
                      return (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => updateChatSettings({ preferredModel: model.id as AIModelId })}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                            isSelected
                              ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 shadow-2xs"
                              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100/70"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold">{model.name}</span>
                              <span className="rounded-md bg-white/90 border border-slate-200 px-1.5 py-0.2 text-[10px] font-semibold text-indigo-700">
                                {model.badge}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">{model.description}</p>
                            {model.requiresPluginId && (
                              <p className="text-[10px] text-sky-700 font-medium mt-0.5">
                                Requires key saved in LUNA Z Plugins (auto-falls back to Gemini if missing).
                              </p>
                            )}
                          </div>
                          {isSelected && (
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                              <Check className="h-3 w-3" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1. Explanation Style Preference */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-2.5">
                  <label className="block text-xs font-bold text-slate-800">
                    Explanation Style & Depth
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Select how LUNA Z structures responses for your prompts
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      {
                        id: "step_by_step",
                        title: "Step-by-Step Clarity",
                        desc: "Clear numbered steps with formulas, derivations & logic",
                      },
                      {
                        id: "detailed",
                        title: "In-Depth & Comprehensive",
                        desc: "Full textbook-level depth with thorough background context",
                      },
                      {
                        id: "concise",
                        title: "Concise & High-Yield",
                        desc: "Crisp bullet points, formula boxes, and key exam takeaways",
                      },
                      {
                        id: "beginner",
                        title: "Beginner / Conceptual",
                        desc: "Zero-jargon explanations with vivid real-life analogies",
                      },
                    ].map((style) => (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => updateChatSettings({ explanationStyle: style.id as any })}
                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                          chatSettings.explanationStyle === style.id
                            ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 font-semibold shadow-2xs"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100/70"
                        }`}
                      >
                        <span className="text-xs font-bold">{style.title}</span>
                        <span className="text-[11px] text-slate-500 mt-0.5">{style.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Language Preference */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs space-y-2.5">
                  <label className="block text-xs font-bold text-slate-800">
                    Preferred Explanation Language
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Set your preferred communication language for chat explanations
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: "auto", label: "Auto Detect", desc: "Matches prompt" },
                      { id: "hinglish", label: "Hinglish", desc: "Hindi + English" },
                      { id: "english", label: "English", desc: "Standard English" },
                      { id: "hindi", label: "Hindi (हिन्दी)", desc: "शुद्ध हिन्दी" },
                    ].map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => updateChatSettings({ languagePreference: lang.id as any })}
                        className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          chatSettings.languagePreference === lang.id
                            ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 font-semibold shadow-2xs"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100/70"
                        }`}
                      >
                        <span className="text-xs font-bold">{lang.label}</span>
                        <span className="text-[10px] text-slate-500">{lang.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Formatting & Toggles */}
                <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-xs divide-y divide-slate-100">
                  {/* LaTeX Math formulas */}
                  <div className="flex items-center justify-between p-3.5 sm:p-4">
                    <div className="pr-3">
                      <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <span>LaTeX Mathematical Formatting</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Render physics and math equations cleanly with KaTeX (e.g., integrals, fractions)
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={chatSettings.latexEnabled}
                        onChange={(e) => updateChatSettings({ latexEnabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>

                  {/* Web Search Grounding */}
                  <div className="flex items-center justify-between p-3.5 sm:p-4">
                    <div className="pr-3">
                      <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-blue-600" />
                        <span>Google Search Grounding</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Verify syllabus updates, current affairs, and link real web sources
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={chatSettings.webSearchEnabled}
                        onChange={(e) => updateChatSettings({ webSearchEnabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>

                  {/* Code syntax highlighting */}
                  <div className="flex items-center justify-between p-3.5 sm:p-4">
                    <div className="pr-3">
                      <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <Code className="h-3.5 w-3.5 text-slate-600" />
                        <span>Code Syntax Highlighting</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Highlight Python, C++, Java, and SQL code with one-click copy buttons
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={chatSettings.codeHighlighting}
                        onChange={(e) => updateChatSettings({ codeHighlighting: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>

                  {/* Desktop Send on Enter */}
                  <div className="flex items-center justify-between p-3.5 sm:p-4">
                    <div className="pr-3">
                      <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <CornerDownLeft className="h-3.5 w-3.5 text-slate-600" />
                        <span>Send on Enter (Desktop)</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Press Enter to send message, Shift + Enter for new lines
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={chatSettings.sendOnEnter}
                        onChange={(e) => updateChatSettings({ sendOnEnter: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>
                </div>

                {/* 4. Font Size Preference */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Type className="h-3.5 w-3.5 text-slate-600" />
                      <span>Chat Reading Text Size</span>
                    </label>
                    <span className="text-[11px] text-slate-500 capitalize">
                      {chatSettings.fontSize === "sm" ? "Compact" : chatSettings.fontSize === "lg" ? "Spacious" : "Normal"}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "sm", label: "Compact (14px)" },
                      { id: "md", label: "Normal (15px)" },
                      { id: "lg", label: "Large (17px)" },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateChatSettings({ fontSize: f.id as any })}
                        className={`rounded-xl border py-2 text-center text-xs font-semibold transition cursor-pointer ${
                          chatSettings.fontSize === f.id
                            ? "border-indigo-600 bg-indigo-50 text-indigo-900 shadow-2xs"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 5: ABOUT */}
            {currentSection === "about" && (
              <div className="space-y-4 animate-fadeIn">
                <div className="flex items-center gap-3 border-b border-slate-200/80 pb-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Info className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      About LUNA Z
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      AI Assistant &amp; Tools Platform
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
                  <div className="flex items-center gap-3.5">
                    <LunaZLogo size="md" />
                    <div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-white uppercase font-sans tracking-wide">
                        LUNA Z v3.0
                      </h4>
                      <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                        AI Assistant Platform
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <p>
                      LUNA Z is an intelligent, multilingual AI assistant platform featuring real-time streaming chat, Hindi, English &amp; Bhojpuri voice interaction, document &amp; spreadsheet intelligence, 15 specialized AI tools, and an authenticated Plugins &amp; Integrations center.
                    </p>
                    <p>
                      With LUNA Z Memory, preferences and study context stay synchronized securely with your account across devices.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-[11px] font-semibold text-slate-400 block">
                          Version
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-100">3.0.0</span>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold text-slate-400 block">
                          Platform
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-100">LUNA Z AI Suite</span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Capabilities
                      </span>
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                        AI Chat • 15 AI Tools • Verified Plugins • Live Web Research • Voice AI • Image Studio • PDF &amp; CSV Analysis
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      );

    if (embedded) {
      return (
        <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 pb-20 md:pb-8 bg-slate-50 dark:bg-slate-950">
          {innerContent}
        </div>
      );
    }

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity duration-200"
          onClick={handleClose}
          aria-hidden="true"
        />
        {innerContent}
      </div>
    );
  }
);

