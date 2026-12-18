import React, { useState, useEffect, useRef, useCallback } from "react";
import { Header, MainNavView } from "./components/Header";
import { WelcomeState } from "./components/WelcomeState";
import { MessageItem } from "./components/MessageItem";
import { ChatInput, ChatInputHandle } from "./components/ChatInput";
import { AIToolsPage } from "./components/AIToolsPage";
import { PluginsPage } from "./components/PluginsPage";
import { HistoryPage } from "./components/HistoryPage";
import { SettingsModal } from "./components/SettingsModal";
import { AccountModal } from "./components/AccountModal";
import { StudentProfileModal } from "./components/StudentProfileModal";
import { StudyPlannerModal } from "./components/StudyPlannerModal";
import { GoalsModal } from "./components/GoalsModal";
import { VoiceConversationOverlay } from "./components/VoiceConversationOverlay";
import { GoogleMapsExplorerModal } from "./components/GoogleMapsExplorerModal";
import { Message, ChatSession, MessageAttachment, AuthUser, StudyPlan, AIResponseMode, AgentExecutionStep, PendingToolAction } from "./types";
import {
  getSavedMemories,
  getRelevantMemoriesForQuery,
  addMemory,
  isMemoryEnabled,
  extractExplicitMemory,
  detectAutomaticStudyMemory,
  detectMemoryProposal,
  subscribeUserMemories,
} from "./utils/memoryUtils";
import {
  getChatSettings,
  getAppTheme,
  applyAppThemeClass,
  saveAppTheme,
  AppThemeMode,
  THEME_CHANGE_EVENT,
} from "./utils/userSettingsService";
import { subscribeUserGoals } from "./utils/goalsService";
import {
  getAuthenticatedUser,
  AUTH_CHANGE_EVENT,
} from "./utils/authService";
import { getStudentProfile } from "./utils/studentContextService";
import {
  getActiveStudyPlan,
  processPlannerChatIntent,
  STUDY_PLAN_CHANGE_EVENT,
} from "./utils/studyPlannerService";
import {
  getUserLocalSessions,
  setUserLocalSessions,
  getUserCurrentSessionId,
  setUserCurrentSessionId,
  subscribeUserSessions,
  saveUserSession,
  deleteUserSession,
} from "./utils/historyService";
import { isImageGenerationQuery, generateAIImage } from "./utils/imageGenUtils";
import {
  fetchServerPluginStatus,
  PLUGINS_CHANGE_EVENT,
  ServerPluginStatusResponse,
} from "./utils/workspacePluginService";
import {
  executeApprovedToolAction,
  routePluginsForUserPrompt,
} from "./utils/pluginToolRouter";
import { auth } from "./firebase";
import { Brain, CheckCircle2, Sparkles, X, Smartphone, ShieldCheck, AlertTriangle, Plug, MapPin, Loader2 } from "lucide-react";

// Helper function to create clean, meaningful titles
function generateSessionTitle(text: string, attachment?: MessageAttachment): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed) {
    // If length is short, use full text; otherwise truncate at 45 chars
    return trimmed.length > 45 ? `${trimmed.substring(0, 42)}...` : trimmed;
  }
  if (attachment?.name) {
    const cleanName = attachment.name.replace(/\.[^/.]+$/, "");
    const prefix =
      attachment.type === "spreadsheet"
        ? "Data:"
        : attachment.type === "pdf" || attachment.type === "document"
        ? "Doc:"
        : "Photo:";
    return `${prefix} ${cleanName.length > 25 ? `${cleanName.substring(0, 22)}...` : cleanName}`;
  }
  if (attachment) {
    if (attachment.type === "spreadsheet") return "Spreadsheet Analysis";
    return attachment.type === "image" ? "Image Analysis" : "Document Analysis";
  }
  return "New Conversation";
}

export default function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => getAuthenticatedUser());

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const user = getAuthenticatedUser();
    return user?.id ? getUserLocalSessions(user.id) : [];
  });

  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    const user = getAuthenticatedUser();
    return user?.id ? getUserCurrentSessionId(user.id) : null;
  });

  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeView, setActiveView] = useState<MainNavView>(() => {
    try {
      const view = new URLSearchParams(window.location.search).get("view");
      if (view === "tools" || view === "plugins" || view === "history" || view === "settings") {
        return view;
      }
    } catch {}
    return "chat";
  });
  const [theme, setTheme] = useState<AppThemeMode>(() => {
    const t = getAppTheme();
    applyAppThemeClass(t);
    return t;
  });
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isStudentProfileOpen, setIsStudentProfileOpen] = useState(false);
  const [isStudyPlannerOpen, setIsStudyPlannerOpen] = useState(false);
  const [isGoalsOpen, setIsGoalsOpen] = useState(false);
  const [isVoiceOverlayOpen, setIsVoiceOverlayOpen] = useState(false);
  const [activeStudyPlan, setActiveStudyPlan] = useState<StudyPlan | null>(() => getActiveStudyPlan(authUser?.id));
  const [memoryToast, setMemoryToast] = useState<{ text: string; visible: boolean; id?: string } | null>(null);
  const [memoryProposal, setMemoryProposal] = useState<{ fact: string; category: any } | null>(null);
  const [userMemories, setUserMemories] = useState(() => getSavedMemories(authUser?.id));
  const [responseMode, setResponseMode] = useState<AIResponseMode>(() => {
    const settings = getChatSettings(authUser?.id);
    return settings.defaultResponseMode || "normal";
  });
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  // LUNA Z Plugins, Google Maps Explorer & Write-Approval State
  const [pluginsInitialId, setPluginsInitialId] = useState<string | null>(null);
  const [isMapsExplorerOpen, setIsMapsExplorerOpen] = useState(false);
  const [mapsInitialQuery, setMapsInitialQuery] = useState<string | undefined>(undefined);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [serverPluginStatus, setServerPluginStatus] = useState<ServerPluginStatusResponse | null>(null);
  const [pendingToolAction, setPendingToolAction] = useState<PendingToolAction | null>(null);
  const [pendingActionBusy, setPendingActionBusy] = useState(false);
  const [unconnectedPluginPrompt, setUnconnectedPluginPrompt] = useState<{ id: string; name: string } | null>(null);

  // Keep theme synchronized across tabs/settings
  useEffect(() => {
    applyAppThemeClass(theme);
    const onThemeEvent = (e: any) => {
      if (e?.detail === "dark" || e?.detail === "light") {
        setTheme(e.detail);
        applyAppThemeClass(e.detail);
      }
    };
    window.addEventListener(THEME_CHANGE_EVENT, onThemeEvent);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, onThemeEvent);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: AppThemeMode = prev === "dark" ? "light" : "dark";
      saveAppTheme(next);
      return next;
    });
  }, []);

  // Listen for Google Maps Platform Demo Key Quota Exceeded
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener("gmp-quota-exceeded", onQuotaExceeded);
    return () => window.removeEventListener("gmp-quota-exceeded", onQuotaExceeded);
  }, []);

  // Sync live server plugin status
  useEffect(() => {
    const refreshPlugins = async () => {
      const status = await fetchServerPluginStatus();
      setServerPluginStatus(status);
    };

    void refreshPlugins();
    window.addEventListener(PLUGINS_CHANGE_EVENT, refreshPlugins);
    return () => window.removeEventListener(PLUGINS_CHANGE_EVENT, refreshPlugins);
  }, [authUser?.id]);

  // Listen for PWA beforeinstallprompt event on Android / Chromium
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsAppInstalled(true);
      setDeferredInstallPrompt(null);
      setShowInstallGuide(false);
      console.log('[LUNA Z PWA] Application installed successfully!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Check if already in standalone mode
    if (window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone) {
      setIsAppInstalled(true);
    }

    // Handle shortcut action URL parameters (e.g. ?action=planner or ?action=goals)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const action = urlParams.get('action');
      if (action === 'planner') {
        setIsStudyPlannerOpen(true);
      } else if (action === 'goals') {
        setIsGoalsOpen(true);
      }
    } catch {
      // Ignore URL parsing errors in sandboxed environments
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleTriggerInstall = useCallback(async () => {
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choiceResult = await deferredInstallPrompt.userChoice;
        if (choiceResult?.outcome === 'accepted') {
          console.log('[LUNA Z PWA] User accepted installation prompt');
          setDeferredInstallPrompt(null);
          setIsAppInstalled(true);
        } else {
          console.log('[LUNA Z PWA] User dismissed installation prompt');
        }
      } catch (err) {
        console.warn('[LUNA Z PWA] Error triggering install prompt:', err);
        setShowInstallGuide(true);
      }
    } else {
      setShowInstallGuide(true);
    }
  }, [deferredInstallPrompt]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatInputRef = useRef<ChatInputHandle>(null);

  // Sync active study plan on auth change or update event
  useEffect(() => {
    setActiveStudyPlan(getActiveStudyPlan(authUser?.id));
  }, [authUser?.id]);

  useEffect(() => {
    const handlePlanChange = () => {
      setActiveStudyPlan(getActiveStudyPlan(authUser?.id));
    };
    window.addEventListener(STUDY_PLAN_CHANGE_EVENT, handlePlanChange);
    return () => window.removeEventListener(STUDY_PLAN_CHANGE_EVENT, handlePlanChange);
  }, [authUser?.id]);

  // Sync memories when auth user changes
  useEffect(() => {
    const uid = authUser?.id || null;
    setUserMemories(getSavedMemories(uid));

    if (uid) {
      const unsubscribe = subscribeUserMemories(uid, (remoteMemories) => {
        setUserMemories(remoteMemories);
      });
      const unsubGoals = subscribeUserGoals(uid, () => {});
      return () => {
        unsubscribe();
        unsubGoals();
      };
    }
  }, [authUser?.id]);

  // Sync auth state across tabs and events
  useEffect(() => {
    const handleAuthChange = (e: any) => {
      const newUser = e.detail !== undefined ? e.detail : getAuthenticatedUser();
      setAuthUser(newUser);
    };
    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
    };
  }, []);

  // Listen for user account changes and sync user-specific history
  useEffect(() => {
    if (!authUser?.id) {
      // On logout: immediately clear the current user's history state from the UI
      setSessions([]);
      setCurrentSessionId(null);
      setMessages([]);
      return;
    }

    const uid = authUser.id;

    // Load locally cached sessions for this specific user UID immediately
    const cached = getUserLocalSessions(uid);
    setSessions(cached);

    const savedActiveId = getUserCurrentSessionId(uid);
    if (savedActiveId && cached.some((s) => s.id === savedActiveId)) {
      setCurrentSessionId(savedActiveId);
      const activeSession = cached.find((s) => s.id === savedActiveId);
      if (activeSession) {
        setMessages(activeSession.messages);
      }
    } else if (cached.length > 0) {
      setCurrentSessionId(cached[0].id);
      setMessages(cached[0].messages);
    } else {
      setCurrentSessionId(null);
      setMessages([]);
    }

    // Subscribe to Firestore for real-time synchronization under this user's UID
    const unsubscribe = subscribeUserSessions(uid, (remoteSessions) => {
      setSessions(remoteSessions);
    });

    return () => {
      unsubscribe();
    };
  }, [authUser?.id]);

  // Sync current session messages when currentSessionId changes
  useEffect(() => {
    if (isLoading) return;
    if (currentSessionId && authUser?.id) {
      const found = sessions.find((s) => s.id === currentSessionId);
      if (found) {
        setMessages(found.messages);
        return;
      }
    }
    if (!currentSessionId) {
      setMessages([]);
    }
  }, [currentSessionId, sessions, authUser?.id, isLoading]);

  // Persist sessions for current authenticated user
  useEffect(() => {
    if (authUser?.id) {
      setUserLocalSessions(authUser.id, sessions);
    }
  }, [sessions, authUser?.id]);

  // Persist active session ID for current authenticated user
  useEffect(() => {
    if (authUser?.id) {
      setUserCurrentSessionId(authUser.id, currentSessionId);
    }
  }, [currentSessionId, authUser?.id]);

  // Scroll to bottom whenever messages update
  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  }, []);

  useEffect(() => {
    scrollToBottom("smooth");
  }, [messages, isLoading, scrollToBottom]);

  // Handle mobile visual viewport resize (keyboard show/hide)
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;

    const handleViewportResize = () => {
      // When visual viewport shrinks (keyboard opened), scroll to bottom
      scrollToBottom("auto");
    };

    window.visualViewport.addEventListener("resize", handleViewportResize);
    return () => {
      window.visualViewport?.removeEventListener("resize", handleViewportResize);
    };
  }, [scrollToBottom]);

  // Start a new chat
  const handleNewChat = useCallback(() => {
    if (isLoading && abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsLoading(false);
    setCurrentSessionId(null);
    if (authUser?.id) {
      setUserCurrentSessionId(authUser.id, null);
    }
    setMessages([]);
    chatInputRef.current?.clear();
    chatInputRef.current?.focus();
  }, [isLoading, authUser?.id]);

  // Switch to a previous conversation from History
  const handleSelectSession = useCallback(
    (sessionId: string) => {
      if (isLoading && abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      setIsLoading(false);
      setCurrentSessionId(sessionId);
      if (authUser?.id) {
        setUserCurrentSessionId(authUser.id, sessionId);
      }
      const targetSession = sessions.find((s) => s.id === sessionId);
      if (targetSession) {
        setMessages(targetSession.messages);
      }
      chatInputRef.current?.clear();
      setTimeout(() => {
        chatInputRef.current?.focus();
      }, 100);
    },
    [isLoading, sessions, authUser?.id]
  );

  // Delete an individual conversation
  const handleDeleteSession = useCallback(
    (sessionId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setSessions((prev) => {
        const filtered = prev.filter((s) => s.id !== sessionId);
        if (authUser?.id) {
          setUserLocalSessions(authUser.id, filtered);
        }
        return filtered;
      });
      if (authUser?.id) {
        deleteUserSession(authUser.id, sessionId);
      }
      if (currentSessionId === sessionId) {
        setCurrentSessionId(null);
        if (authUser?.id) {
          setUserCurrentSessionId(authUser.id, null);
        }
        setMessages([]);
      }
    },
    [currentSessionId, authUser?.id]
  );

  // Clean error message formatter so raw JSON is never shown to the user
  const formatUserFriendlyError = useCallback((err: any): string => {
    if (!err) return "LUNA Z is temporarily unavailable. Please try again in a moment.";
    let msg = typeof err === "string" ? err : err.message || String(err);

    // Extract from JSON error if stringified JSON
    try {
      if (msg.includes("{") && msg.includes("}")) {
        const match = msg.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (parsed?.error?.message) {
            let inner = parsed.error.message;
            try {
              const nested = JSON.parse(inner);
              if (nested?.error?.message) inner = nested.error.message;
            } catch {
              // keep inner
            }
            msg = inner;
          }
        }
      }
    } catch {
      // ignore
    }

    const lower = msg.toLowerCase();
    if (
      lower.includes("503") ||
      lower.includes("high demand") ||
      lower.includes("unavailable") ||
      lower.includes("overloaded")
    ) {
      return "LUNA Z is currently experiencing high demand. Please tap Retry in a moment.";
    }
    if (
      lower.includes("429") ||
      lower.includes("quota") ||
      lower.includes("rate limit")
    ) {
      return "Rate limit reached. Please wait a few seconds and tap Retry.";
    }
    if (
      lower.includes("network") ||
      lower.includes("failed to fetch") ||
      lower.includes("econnreset")
    ) {
      return "Network connection issue. Please check your connection and try again.";
    }

    // If still looks like JSON or unformatted error, give friendly default
    if (msg.includes("{\n") || msg.startsWith("{") || msg.includes("ApiError")) {
      return "LUNA Z is currently experiencing high demand. Please tap Retry in a moment.";
    }

    return msg;
  }, []);

  // Send message with optional attachment (Image or PDF)
  const handleSendMessage = useCallback(
    async (textToSend: string, attachment?: MessageAttachment) => {
      const content = textToSend.trim();
      if ((!content && !attachment) || isLoading) return;

      const userMessage: Message = {
        id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        role: "user",
        content,
        attachment,
        image: attachment, // backwards compatibility
        timestamp: Date.now(),
        status: "complete",
      };

      const assistantMessageId = `msg-${Date.now() + 1}-${Math.random().toString(36).substring(2, 7)}`;
      const initialAssistantMessage: Message = {
        id: assistantMessageId,
        role: "assistant",
        content: "",
        timestamp: Date.now(),
        status: "streaming",
        sources: [],
        responseMode,
        spreadsheetAnalysis: attachment?.spreadsheetAnalysis,
      };

      const newMessages = [...messages, userMessage, initialAssistantMessage];
      setMessages(newMessages);
      setIsLoading(true);

      // Determine active session ID and update sessions list
      let activeSessionId = currentSessionId;
      let sessionTitle = "";
      if (!activeSessionId) {
        activeSessionId = `session-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        setCurrentSessionId(activeSessionId);
        sessionTitle = generateSessionTitle(content, attachment);

        const newSession: ChatSession = {
          id: activeSessionId,
          userId: authUser?.id || undefined,
          title: sessionTitle,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: newMessages,
        };

        setSessions((prev) => [newSession, ...prev]);
        if (authUser?.id) {
          setUserCurrentSessionId(authUser.id, activeSessionId);
          saveUserSession(authUser.id, newSession);
        }
      } else {
        // Continuing an existing conversation: update messages and reorder to top
        const existing = sessions.find((s) => s.id === activeSessionId);
        sessionTitle = existing?.title || generateSessionTitle(content, attachment);

        setSessions((prev) => {
          const currentExisting = prev.find((s) => s.id === activeSessionId);
          const otherSessions = prev.filter((s) => s.id !== activeSessionId);

          const updatedSession: ChatSession = currentExisting
            ? {
                ...currentExisting,
                updatedAt: Date.now(),
                messages: newMessages,
              }
            : {
                id: activeSessionId,
                userId: authUser?.id || undefined,
                title: sessionTitle,
                createdAt: Date.now(),
                updatedAt: Date.now(),
                messages: newMessages,
              };

          return [updatedSession, ...otherSessions];
        });

        if (authUser?.id) {
          saveUserSession(authUser.id, {
            id: activeSessionId,
            userId: authUser.id,
            title: sessionTitle,
            createdAt: existing?.createdAt || Date.now(),
            updatedAt: Date.now(),
            messages: newMessages,
          });
        }
      }

      // Check if message is a Personal Study Planner command / intent
      if (content && !attachment) {
        try {
          const plannerIntent = await processPlannerChatIntent(content, authUser?.id);
          if (plannerIntent && plannerIntent.executed && plannerIntent.message) {
            const updated = getActiveStudyPlan(authUser?.id);
            setActiveStudyPlan(updated);

            // Immediately satisfy the assistant response with the planner result
            const finalAssistantMsg: Message = {
              id: assistantMessageId,
              role: "assistant",
              content: plannerIntent.message,
              timestamp: Date.now(),
              status: "complete",
            };

            const completedMessages = [...messages, userMessage, finalAssistantMsg];
            setMessages(completedMessages);
            setIsLoading(false);

            if (authUser?.id && activeSessionId) {
              saveUserSession(authUser.id, {
                id: activeSessionId,
                userId: authUser.id,
                title: sessionTitle,
                createdAt: Date.now(),
                updatedAt: Date.now(),
                messages: completedMessages,
              });
            }
            return;
          }
        } catch {
          // Continue to normal AI generation if intent parser encounters an error
        }
      }

      // Process LUNA Z Memory safely in background if memory is enabled
      const memoryActive = isMemoryEnabled(authUser?.id);
      if (memoryActive && content) {
        try {
          const explicit = extractExplicitMemory(content);
          if (explicit) {
            const res = addMemory(explicit.fact, explicit.category, authUser?.id);
            if (res.success) {
              setMemoryToast({ text: `Remembered: "${explicit.fact}"`, visible: true });
              setTimeout(() => {
                setMemoryToast((prev) => (prev ? { ...prev, visible: false } : null));
              }, 4000);
            }
          } else {
            // Check for automatic study memory (weak subjects, target exams, chapters)
            const autoDetected = detectAutomaticStudyMemory(content);
            if (autoDetected) {
              const res = addMemory(autoDetected.fact, autoDetected.category, authUser?.id, true);
              if (res.success) {
                setMemoryToast({ text: `Saved to Memory: "${autoDetected.fact}"`, visible: true });
                setTimeout(() => {
                  setMemoryToast((prev) => (prev ? { ...prev, visible: false } : null));
                }, 4000);
              }
            } else {
              // Check if we should propose remembering a specific preference
              const proposal = detectMemoryProposal(content, userMemories);
              if (proposal) {
                setMemoryProposal(proposal);
              }
            }
          }
        } catch {
          // Failure in memory must NEVER disrupt or crash the chat
        }
      }

      // Set up abort controller
      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      // Check if message is requesting an AI Image Generation
      const isImageRequest = !attachment && isImageGenerationQuery(content, messages);
      if (isImageRequest) {
        // Set assistant message to streaming visual state
        setMessages((curr) =>
          curr.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  isImageGeneration: true,
                  status: "streaming",
                  content: content,
                }
              : msg
          )
        );

        // Find previous generated image prompt for context if available
        const prevImageMsg = messages
          .slice()
          .reverse()
          .find((m) => m.generatedImage);
        const prevPrompt = prevImageMsg?.generatedImage?.prompt;

        try {
          const result = await generateAIImage(content, authUser?.id, prevPrompt, abortController.signal);

          if (result.success && result.imageUrl) {
            const completedAssistantMsg: Message = {
              id: assistantMessageId,
              role: "assistant",
              content: "",
              isImageGeneration: true,
              generatedImage: {
                url: result.imageUrl,
                prompt: result.prompt || content,
                aspectRatio: result.aspectRatio,
                resolution: result.resolution,
                createdAt: Date.now(),
              },
              remainingDailyImages: result.remainingToday,
              timestamp: Date.now(),
              status: "complete",
            };

            const finalMessages = [...messages, userMessage, completedAssistantMsg];
            setMessages(finalMessages);
            setIsLoading(false);

            if (authUser?.id && activeSessionId) {
              saveUserSession(authUser.id, {
                id: activeSessionId,
                userId: authUser.id,
                title: sessionTitle,
                createdAt: Date.now(),
                updatedAt: Date.now(),
                messages: finalMessages,
              });
            }
            return;
          } else {
            throw new Error(result.error || "Failed to generate image.");
          }
        } catch (imgErr: any) {
          if (imgErr?.name === "AbortError") {
            setIsLoading(false);
            return;
          }
          const errText = formatUserFriendlyError(imgErr?.message || imgErr);
          setMessages((curr) =>
            curr.map((msg) =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    isImageGeneration: true,
                    status: "error",
                    error: errText,
                  }
                : msg
            )
          );
          setIsLoading(false);
          return;
        }
      }

      try {
        // Prepare message history for API (include up to last 20 messages for rich conversational context)
        const historyForApi = newMessages
          .slice(0, -1) // exclude current empty assistant placeholder
          .slice(-20)
          .map((m) => {
            const att = m.attachment || m.image || m.file;
            return {
              role: m.role,
              content: m.content,
              attachment: att
                ? {
                    type: att.type,
                    data: att.data,
                    mimeType: att.mimeType,
                    name: att.name,
                    extractedText: att.extractedText,
                  }
                : undefined,
              image: att
                ? {
                    type: att.type,
                    data: att.data,
                    mimeType: att.mimeType,
                    name: att.name,
                    extractedText: att.extractedText,
                  }
                : undefined,
            };
          });

        const currentMemories = getSavedMemories(authUser?.id);
        const relevantMemories = getRelevantMemoriesForQuery(content, currentMemories, 18);
        const currentChatSettings = getChatSettings(authUser?.id);

        // Auto-discover & run safe read-only plugin lookups (never auto-executes writes)
        let pluginContextSummary = "";
        let pluginSources: any[] = [];
        if (content) {
          try {
            const routeRes = await routePluginsForUserPrompt(content, serverPluginStatus);
            pluginContextSummary = routeRes.pluginContextSummary;
            pluginSources = routeRes.sources;

            if (routeRes.pendingApprovalAction) {
              setPendingToolAction(routeRes.pendingApprovalAction);
              pluginContextSummary +=
                `\n\n[PENDING APPROVAL ACTION PREPARED]\n` +
                `LUNA Z prepared an Approval Card for "${routeRes.pendingApprovalAction.actionTitle}". ` +
                `Tell the user cleanly to review the details and click "Approve & Execute" below before anything is sent or modified.`;
            }
            if (routeRes.unconnectedHintPlugin) {
              setUnconnectedPluginPrompt(routeRes.unconnectedHintPlugin);
            }
            if (routeRes.suggestMapsExplorer) {
              setMapsInitialQuery(routeRes.suggestMapsExplorer.query);
            }
          } catch {
            // Non-blocking plugin router
          }
        }

        const firebaseIdToken = auth.currentUser
          ? await auth.currentUser.getIdToken().catch(() => null)
          : null;

        // Safety timeout in case the connection stalls
        const clientTimeout = setTimeout(() => {
          if (abortControllerRef.current) {
            abortControllerRef.current.abort();
          }
        }, 45000);

        let response: Response;
        try {
          const currentPlan = getActiveStudyPlan(authUser?.id);
          const todayISO = new Date().toISOString().split("T")[0];

          response = await fetch("/api/chat/stream", {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
              ...(firebaseIdToken ? { Authorization: `Bearer ${firebaseIdToken}` } : {}),
            },
            body: JSON.stringify({
              messages: historyForApi,
              memories: relevantMemories,
              memoryEnabled: memoryActive,
              preferredModel: currentChatSettings.preferredModel,
              responseMode,
              pluginContextSummary: pluginContextSummary || undefined,
              studentProfile: getStudentProfile(authUser?.id),
              studyPlan: currentPlan
                ? {
                    examTarget: currentPlan.examTarget,
                    examDate: currentPlan.examDate,
                    dailyStudyMinutes: currentPlan.dailyStudyMinutes,
                    todayTasks: currentPlan.tasks.filter((t) => t.date === todayISO),
                  }
                : undefined,
            }),
            signal: abortController.signal,
          });
        } finally {
          clearTimeout(clientTimeout);
        }

        if (!response.ok) {
          let errDetails = "Network response was not ok";
          try {
            const errJson = await response.json();
            if (errJson.error) errDetails = errJson.error;
          } catch {
            // ignore
          }
          throw new Error(errDetails);
        }

        if (!response.body) {
          throw new Error("No response body received from stream.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let accumulatedText = "";
        let collectedSources: any[] = [];
        let collectedGroundingMetadata: any = null;
        let buffer = "";
        let streamError: string | null = null;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;

            const dataPayload = trimmed.replace(/^data:\s*/, "");
            if (dataPayload === "[DONE]") {
              break;
            }

            try {
              const parsed = JSON.parse(dataPayload);
              if (parsed.error) {
                streamError = parsed.error;
                break;
              } else if (parsed.text) {
                accumulatedText += parsed.text;
                // Update message in state
                setMessages((current) =>
                  current.map((msg) =>
                    msg.id === assistantMessageId
                      ? {
                          ...msg,
                          content: accumulatedText,
                          status: "streaming",
                        }
                      : msg
                  )
                );
              } else if (parsed.agentSteps && Array.isArray(parsed.agentSteps)) {
                const steps: AgentExecutionStep[] = parsed.agentSteps;
                setMessages((current) =>
                  current.map((msg) =>
                    msg.id === assistantMessageId
                      ? {
                          ...msg,
                          agentSteps: steps,
                          modelUsed: parsed.modelUsed || msg.modelUsed,
                        }
                      : msg
                  )
                );
              } else if (parsed.groundingMetadata) {
                collectedGroundingMetadata = parsed.groundingMetadata;
                if (Array.isArray(parsed.groundingMetadata.sources)) {
                  collectedSources = parsed.groundingMetadata.sources;
                }
                setMessages((current) =>
                  current.map((msg) =>
                    msg.id === assistantMessageId
                      ? {
                          ...msg,
                          groundingMetadata: parsed.groundingMetadata,
                          sources: collectedSources,
                        }
                      : msg
                  )
                );
              }
            } catch (e: any) {
              if (dataPayload !== "[DONE]") {
                console.error("SSE parse error", e);
              }
            }
          }

          if (streamError) {
            break;
          }
        }

        if (streamError) {
          throw new Error(streamError);
        }

        if (!accumulatedText.trim()) {
          throw new Error("No response was generated. Please tap Retry.");
        }

        // Finalize assistant message
        const mergedPluginSources = [...collectedSources, ...pluginSources].filter(
          (src, idx, arr) =>
            src &&
            typeof src.url === "string" &&
            arr.findIndex((item) => item?.url === src.url) === idx
        );
        setMessages((current) => {
          const finalized = current.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  content: accumulatedText,
                  status: "complete" as const,
                  groundingMetadata: collectedGroundingMetadata || msg.groundingMetadata,
                  sources:
                    mergedPluginSources.length > 0
                      ? mergedPluginSources
                      : msg.sources || [],
                }
              : msg
          );

          // Update session storage and Firestore with finalized message
          if (activeSessionId) {
            setSessions((prev) => {
              const existing = prev.find((s) => s.id === activeSessionId);
              const otherSessions = prev.filter((s) => s.id !== activeSessionId);
              const updatedSession: ChatSession = existing
                ? {
                    ...existing,
                    updatedAt: Date.now(),
                    messages: finalized,
                  }
                : {
                    id: activeSessionId,
                    userId: authUser?.id || undefined,
                    title: sessionTitle,
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                    messages: finalized,
                  };

              if (authUser?.id) {
                saveUserSession(authUser.id, updatedSession);
              }

              return [updatedSession, ...otherSessions];
            });
          }
          return finalized;
        });

        return accumulatedText;
      } catch (err: any) {
        if (err.name === "AbortError") {
          // Generation stopped by user
          setMessages((current) =>
            current.map((msg) =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    status: "complete" as const,
                  }
                : msg
            )
          );
        } else {
          const friendlyError = formatUserFriendlyError(err);
          setMessages((current) =>
            current.map((msg) =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    status: "error" as const,
                    error: friendlyError,
                  }
                : msg
            )
          );
        }
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    },
    [messages, isLoading, currentSessionId, formatUserFriendlyError, authUser, sessions, responseMode]
  );

  // Stop generation
  const handleStopGenerating = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  // Retry or Regenerate last prompt
  const handleRetry = useCallback(() => {
    if (messages.length < 2 || isLoading) return;
    const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
    if (lastUserMessage) {
      // Remove the last assistant message (whether error or complete) so we don't duplicate
      setMessages((prev) => {
        const copy = [...prev];
        for (let i = copy.length - 1; i >= 0; i--) {
          if (copy[i].role === "assistant") {
            copy.splice(i, 1);
            break;
          }
        }
        // Also remove the last user message because handleSendMessage will append it fresh
        for (let i = copy.length - 1; i >= 0; i--) {
          if (copy[i].id === lastUserMessage.id) {
            copy.splice(i, 1);
            break;
          }
        }
        return copy;
      });
      setTimeout(() => {
        handleSendMessage(
          lastUserMessage.content,
          lastUserMessage.attachment || lastUserMessage.image
        );
      }, 20);
    }
  }, [messages, isLoading, handleSendMessage]);

  return (
    <div className="flex h-[100dvh] min-h-[100dvh] w-full flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-sky-500 selection:text-white overscroll-none pb-[52px] md:pb-0">
      {/* Google Maps Demo Key Quota Exceeded Sticky Alert */}
      {gmpQuotaExceeded && (
        <div
          id="gmp-quota-banner"
          className="z-40 flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-950"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              <strong>Google Maps quota limit reached:</strong> Maps features are temporarily limited by Google Maps Platform demo key quotas.{" "}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline text-amber-900"
              >
                Learn how to resolve or upgrade billing
              </a>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setGmpQuotaExceeded(false)}
            className="rounded-lg px-2 py-1 text-[11px] font-semibold hover:bg-amber-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Navigation Bar & Mobile Bottom Nav */}
      <Header
        activeView={activeView}
        onSelectView={(v) => {
          if (v !== "plugins") setPluginsInitialId(null);
          setActiveView(v);
        }}
        onNewChat={handleNewChat}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        user={authUser}
        onOpenAccount={() => setIsAccountOpen(true)}
      />

      {/* Main Workspace Container */}
      <main className="relative flex flex-1 flex-col overflow-hidden">
        {/* VIEW 1: CHAT */}
        {activeView === "chat" && (
          <>
            {/* Floating Memory Notification Toast */}
            {memoryToast && memoryToast.visible && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-md w-[92%] sm:w-auto animate-fadeIn pointer-events-auto">
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-purple-950/95 text-purple-100 px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md border border-purple-700/60">
                  <div className="flex items-center gap-2 min-w-0">
                    <Brain className="h-4 w-4 text-purple-300 shrink-0" />
                    <span className="truncate">{memoryToast.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMemoryToast(null);
                      setActiveView("settings");
                    }}
                    className="shrink-0 text-[11px] font-semibold text-purple-300 hover:text-white underline ml-1 cursor-pointer"
                  >
                    View
                  </button>
                </div>
              </div>
            )}

            {/* Interactive Memory Proposal Banner */}
            {memoryProposal && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-md w-[92%] sm:w-auto animate-fadeIn pointer-events-auto">
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3.5 shadow-xl border border-purple-200 dark:border-purple-800">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 shrink-0 mt-0.5">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                        Remember this for future chats?
                      </p>
                      <p className="text-[11px] text-purple-700 dark:text-purple-300 font-medium truncate mt-0.5">
                        &ldquo;{memoryProposal.fact}&rdquo;
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        addMemory(memoryProposal.fact, memoryProposal.category, authUser?.id);
                        setMemoryProposal(null);
                        setMemoryToast({ text: `Remembered: "${memoryProposal.fact}"`, visible: true });
                        setTimeout(() => setMemoryToast(null), 3500);
                      }}
                      className="rounded-xl bg-purple-600 px-2.5 py-1 text-xs font-bold text-white shadow-2xs hover:bg-purple-700 transition cursor-pointer"
                    >
                      Remember
                    </button>
                    <button
                      type="button"
                      onClick={() => setMemoryProposal(null)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 transition cursor-pointer"
                    >
                      Skip
                    </button>
                  </div>
                </div>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="flex flex-1 overflow-y-auto overscroll-contain">
                <WelcomeState
                  onSelectPrompt={handleSendMessage}
                  onOpenMyGoals={() => setIsGoalsOpen(true)}
                  onOpenStudyPlanner={() => setIsStudyPlannerOpen(true)}
                  onOpenTools={() => setActiveView("tools")}
                  userId={authUser?.id}
                />
              </div>
            ) : (
              <div
                id="chat-messages-scroll-area"
                className="flex-1 overflow-y-auto px-2.5 py-3 sm:px-6 sm:py-5 overscroll-contain"
              >
                <div className="mx-auto max-w-3xl space-y-3 sm:space-y-4">
                  {messages.map((msg, idx) => (
                    <MessageItem
                      key={msg.id}
                      message={msg}
                      onRetry={msg.status === "error" ? handleRetry : undefined}
                      onRegenerate={
                        msg.role === "assistant" &&
                        msg.status === "complete" &&
                        idx === messages.length - 1 &&
                        !isLoading
                          ? handleRetry
                          : undefined
                      }
                      onGenerateVariation={(prompt) => handleSendMessage(`Make another variation of: ${prompt}`)}
                    />
                  ))}
                  <div ref={messagesEndRef} className="h-2 sm:h-4" />
                </div>
              </div>
            )}

            {/* Quick Connect Plugin Prompt (if user asked about an unconnected Workspace/3P plugin) */}
            {unconnectedPluginPrompt && (
              <div className="mx-auto w-full max-w-3xl px-3 pb-2 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 px-3.5 py-2 text-xs text-sky-900 dark:text-sky-100">
                  <div className="flex items-center gap-2">
                    <Plug className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>
                      <strong>{unconnectedPluginPrompt.name}</strong> is not connected. Connect it in Plugins to enable live access.
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPluginsInitialId(unconnectedPluginPrompt.id);
                        setActiveView("plugins");
                        setUnconnectedPluginPrompt(null);
                      }}
                      className="rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-700 cursor-pointer"
                    >
                      Connect {unconnectedPluginPrompt.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnconnectedPluginPrompt(null)}
                      className="rounded-lg px-2 py-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            )}

        {/* Quick Maps Explorer Pill if user asked a location/places query */}
        {mapsInitialQuery && !isMapsExplorerOpen && (
          <div className="mx-auto w-full max-w-3xl px-3 pb-2 shrink-0">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3.5 py-2 text-xs text-emerald-900 dark:text-emerald-100">
              <div className="flex items-center gap-2 truncate">
                <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">Explore places on interactive Google Maps</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMapsExplorerOpen(true)}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Open Maps
                </button>
                <button
                  type="button"
                  onClick={() => setMapsInitialQuery(undefined)}
                  className="rounded-lg px-2 py-1 text-[11px] text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 cursor-pointer"
                >
                  Hide
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Explicit Write-Action Approval Card (Always Required Before Mutations) */}
        {pendingToolAction && (
          <div className="mx-auto w-full max-w-3xl px-3 pb-2.5 shrink-0 animate-fadeIn">
            <div className="rounded-2xl border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-900 p-3.5 shadow-md space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Approval Required: {pendingToolAction.actionTitle}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {pendingToolAction.pluginName} • {pendingToolAction.targetSummary}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingToolAction(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                  aria-label="Cancel action"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(pendingToolAction.payload).map(([fieldKey, fieldVal]) => (
                  <div key={fieldKey} className={fieldKey === 'body' || fieldKey === 'content' || fieldKey === 'description' ? 'sm:col-span-2' : ''}>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-0.5">
                      {fieldKey}
                    </label>
                    <input
                      type="text"
                      value={fieldVal}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setPendingToolAction((curr) =>
                          curr
                            ? {
                                ...curr,
                                payload: { ...curr.payload, [fieldKey]: nextVal },
                              }
                            : null
                        );
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={pendingActionBusy}
                  onClick={() => setPendingToolAction(null)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={pendingActionBusy}
                  onClick={async () => {
                    if (!pendingToolAction) return;
                    setPendingActionBusy(true);
                    try {
                      const resultMarkdown = await executeApprovedToolAction(pendingToolAction);
                      setMessages((prev) => [
                        ...prev,
                        {
                          id: `msg-act-${Date.now()}`,
                          role: "assistant",
                          content: resultMarkdown,
                          timestamp: Date.now(),
                          status: "complete",
                        },
                      ]);
                      setPendingToolAction(null);
                    } catch (err: any) {
                      setMessages((prev) => [
                        ...prev,
                        {
                          id: `msg-act-err-${Date.now()}`,
                          role: "assistant",
                          content: `Action paused: ${err?.message || "Execution failed."}`,
                          timestamp: Date.now(),
                          status: "complete",
                        },
                      ]);
                    } finally {
                      setPendingActionBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                >
                  {pendingActionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>Approve & Execute</span>
                </button>
              </div>
            </div>
          </div>
        )}

            {/* Input Bar */}
            <ChatInput
              ref={chatInputRef}
              onSend={handleSendMessage}
              onStop={handleStopGenerating}
              isLoading={isLoading}
              onOpenVoice={() => setIsVoiceOverlayOpen(true)}
              responseMode={responseMode}
              onChangeResponseMode={setResponseMode}
            />
          </>
        )}

        {/* VIEW 2: AI TOOLS (15 FUNCTIONAL TOOLS) */}
        {activeView === "tools" && (
          <AIToolsPage
            userId={authUser?.id}
            onOpenVoice={() => setIsVoiceOverlayOpen(true)}
            onOpenStudyPlanner={() => setIsStudyPlannerOpen(true)}
            onOpenMyGoals={() => setIsGoalsOpen(true)}
            onSendToChat={(promptText) => {
              setActiveView("chat");
              void handleSendMessage(promptText);
            }}
          />
        )}

        {/* VIEW 3: PLUGINS & INTEGRATIONS CENTER */}
        {activeView === "plugins" && (
          <PluginsPage
            user={authUser}
            initialPluginId={pluginsInitialId}
            onOpenMapsExplorer={() => setIsMapsExplorerOpen(true)}
            onOpenAccountModal={() => setIsAccountOpen(true)}
            onPickedDriveFiles={(files) => {
              if (files.length > 0) {
                const listStr = files.map((f) => `"${f.name}"`).join(", ");
                setActiveView("chat");
                void handleSendMessage(
                  `I selected ${listStr} from Google Drive via Google Picker. Help me organize or summarize these files.`
                );
              }
            }}
          />
        )}

        {/* VIEW 4: HISTORY */}
        {activeView === "history" && (
          <HistoryPage
            sessions={sessions}
            currentSessionId={currentSessionId}
            onSelectSession={(id) => {
              handleSelectSession(id);
              setActiveView("chat");
            }}
            onDeleteSession={handleDeleteSession}
            onNewChat={() => {
              handleNewChat();
              setActiveView("chat");
            }}
          />
        )}

        {/* VIEW 5: SETTINGS */}
        {activeView === "settings" && (
          <SettingsModal
            embedded
            isOpen
            onClose={() => setActiveView("chat")}
            user={authUser}
            onOpenAccount={() => setIsAccountOpen(true)}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onInstallApp={handleTriggerInstall}
            isInstallable={!isAppInstalled}
          />
        )}
      </main>

      {/* Google Maps & Places Explorer Modal */}
      <GoogleMapsExplorerModal
        isOpen={isMapsExplorerOpen}
        onClose={() => setIsMapsExplorerOpen(false)}
        initialQuery={mapsInitialQuery}
        userId={authUser?.id}
      />

      {/* Student & Academic Profile Modal */}
      <StudentProfileModal
        isOpen={isStudentProfileOpen}
        onClose={() => setIsStudentProfileOpen(false)}
        userId={authUser?.id}
        userName={authUser?.name}
      />

      {/* My Goals Modal */}
      <GoalsModal
        isOpen={isGoalsOpen}
        onClose={() => setIsGoalsOpen(false)}
        userId={authUser?.id}
        onOpenChatWithPrompt={(prompt) => {
          setActiveView("chat");
          void handleSendMessage(prompt);
        }}
      />

      {/* Personal Study Planner Modal */}
      <StudyPlannerModal
        isOpen={isStudyPlannerOpen}
        onClose={() => setIsStudyPlannerOpen(false)}
        userId={authUser?.id}
        onOpenChatWithPrompt={(prompt) => {
          setActiveView("chat");
          void handleSendMessage(prompt);
        }}
      />

      {/* Account Profile & Google Sign In Dialog */}
      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        user={authUser}
        onAuthChange={setAuthUser}
      />

      {/* Real-Time Natural Voice AI Conversation Overlay */}
      <VoiceConversationOverlay
        isOpen={isVoiceOverlayOpen}
        onClose={() => setIsVoiceOverlayOpen(false)}
        onSendMessage={handleSendMessage}
        userId={authUser?.id}
        lastAssistantMessage={
          messages.filter((m) => m.role === "assistant" && m.status === "complete").slice(-1)[0]?.content
        }
        isGenerating={isLoading}
      />

      {/* PWA Installation Instructions Modal */}
      {showInstallGuide && (
        <div
          id="pwa-install-modal-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setShowInstallGuide(false)}
        >
          <div
            id="pwa-install-modal-card"
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Install LUNA Z App</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Fast, offline-ready AI workspace</p>
                </div>
              </div>
              <button
                type="button"
                id="btn-close-pwa-modal"
                onClick={() => setShowInstallGuide(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <div className="flex items-start gap-2.5">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px]">
                  1
                </div>
                <p>
                  <strong>On Android (Chrome):</strong> Tap the <strong>3 dots (⋮)</strong> menu at the top right of your browser.
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px]">
                  2
                </div>
                <p>
                  Select <strong>&ldquo;Install app&rdquo;</strong> or <strong>&ldquo;Add to Home screen&rdquo;</strong>.
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px]">
                  3
                </div>
                <p>
                  <strong>On iPhone / iPad (Safari):</strong> Tap the <strong>Share</strong> button and choose <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              id="btn-confirm-install-guide"
              onClick={() => setShowInstallGuide(false)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-semibold text-xs shadow-xs hover:bg-indigo-700 active:scale-98 transition cursor-pointer"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
