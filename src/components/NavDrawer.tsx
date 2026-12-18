import React, { useMemo } from "react";
import {
  Settings,
  Plus,
  MessageSquare,
  Trash2,
  ChevronRight,
  Clock,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  User,
  Download,
  Smartphone,
  Mic,
  Plug,
  MapPin,
} from "lucide-react";
import { AuthUser, ChatSession } from "../types";
import { AidoLogo } from "./AidoLogo";

interface NavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNewChat: () => void;
  onOpenVoice?: () => void;
  onOpenSettings: () => void;
  onOpenAccount: () => void;
  onOpenPlugins?: () => void;
  onOpenMaps?: () => void;
  onInstallApp?: () => void;
  isInstallable?: boolean;
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
  user: AuthUser | null;
}

export const NavDrawer: React.FC<NavDrawerProps> = React.memo(
  ({
    isOpen,
    onClose,
    onNewChat,
    onOpenVoice,
    onOpenSettings,
    onOpenAccount,
    onOpenPlugins,
    onOpenMaps,
    onInstallApp,
    isInstallable,
    sessions = [],
    currentSessionId,
    onSelectSession,
    onDeleteSession,
    user,
  }) => {
    if (!isOpen) return null;

    // Relative date formatting
    const formatDate = (ts?: number | string | Date): string => {
      if (!ts) return "Recently";
      try {
        const date = new Date(ts);
        if (isNaN(date.getTime())) return "Recently";
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        const timeStr = date.toLocaleTimeString([], {
          hour: "numeric",
          minute: "2-digit",
        });

        if (diffDays === 0 && now.getDate() === date.getDate()) {
          return `Today, ${timeStr}`;
        }
        if (diffDays <= 1) {
          return `Yesterday`;
        }
        if (diffDays < 7) {
          return date.toLocaleDateString([], { weekday: "short" });
        }
        return date.toLocaleDateString([], {
          month: "short",
          day: "numeric",
        });
      } catch {
        return "Recently";
      }
    };

    const safeSessions = useMemo(() => {
      return Array.isArray(sessions)
        ? sessions.filter((s): s is ChatSession => Boolean(s && s.id))
        : [];
    }, [sessions]);

    return (
      <div
        id="edonra-nav-drawer-overlay"
        className="fixed inset-0 z-50 flex overflow-hidden select-none"
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-200"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Drawer panel sliding in from the left */}
        <aside
          id="edonra-nav-drawer-panel"
          aria-label="Navigation Drawer"
          className="relative z-10 flex h-full w-full max-w-[288px] sm:max-w-[310px] flex-col bg-slate-900 text-slate-100 shadow-2xl border-r border-slate-800/80 animate-slideInLeft"
        >
          {/* TOP AREA: LUNA Z Header */}
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800/70 bg-slate-950/40">
            <div className="flex items-center gap-2.5">
              <AidoLogo size="sm" variant="glass-dark" withGlow={false} />
              <span className="font-bold tracking-tight text-sm text-slate-100 font-sans">
                LUNA Z
              </span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              Menu
            </span>
          </div>

          {/* MAIN AREA: 1. New Chat + 2. History */}
          <div className="flex-1 flex flex-col min-h-0 p-3 overflow-hidden">
            {/* Item 1: ＋ New Chat & 🎙️ Voice AI */}
            <div className="grid grid-cols-2 gap-2 mb-3 shrink-0">
              <button
                type="button"
                id="btn-drawer-new-chat"
                onClick={() => {
                  onNewChat();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-900/30 transition hover:bg-indigo-500 active:scale-98 touch-manipulation cursor-pointer"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>New Chat</span>
              </button>

              <button
                type="button"
                id="btn-drawer-voice-ai"
                onClick={() => {
                  onClose();
                  if (onOpenVoice) onOpenVoice();
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-gradient-to-r from-rose-950/60 to-slate-900 px-3 py-2.5 text-xs font-semibold text-rose-300 shadow-md transition hover:bg-rose-900/40 hover:border-rose-400 active:scale-98 touch-manipulation cursor-pointer"
              >
                <div className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                <Mic className="h-4 w-4 text-rose-400" />
                <span>Voice AI</span>
              </button>
            </div>

            {/* LUNA-Z Plugins & Google Maps Quick Bar */}
            {(onOpenPlugins || onOpenMaps) && (
              <div className="grid grid-cols-2 gap-2 mb-3 shrink-0">
                {onOpenPlugins && (
                  <button
                    type="button"
                    id="btn-drawer-lunaz-plugins"
                    onClick={() => {
                      onClose();
                      onOpenPlugins();
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-950/60 px-2.5 py-2 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-900/50 cursor-pointer"
                  >
                    <Plug className="h-3.5 w-3.5 text-sky-400" />
                    <span>LUNA-Z Plugins</span>
                  </button>
                )}
                {onOpenMaps && (
                  <button
                    type="button"
                    id="btn-drawer-google-maps"
                    onClick={() => {
                      onClose();
                      onOpenMaps();
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-2.5 py-2 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-900/50 cursor-pointer"
                  >
                    <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Maps Explorer</span>
                  </button>
                )}
              </div>
            )}

            {/* Item 2: 💬 History Header */}
            <div className="flex items-center justify-between px-1 py-1 mb-1.5 shrink-0 text-slate-400">
              <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-300">
                <MessageSquare className="h-3.5 w-3.5 text-indigo-400" />
                <span>History</span>
              </div>
              {safeSessions.length > 0 && (
                <span className="rounded-full bg-slate-800/90 px-2 py-0.5 text-[10px] font-bold text-slate-300 border border-slate-700/60">
                  {safeSessions.length}
                </span>
              )}
            </div>

            {/* Scrollable Conversation History List */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5 overscroll-contain">
              {safeSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 px-2 text-center select-none text-slate-500">
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800/80 text-slate-400">
                    <Clock className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-medium text-slate-400">
                    No conversations yet
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 max-w-[180px] leading-relaxed">
                    Start a new chat to begin learning.
                  </p>
                </div>
              ) : (
                safeSessions.map((s) => {
                  const isSelected = s.id === currentSessionId;
                  const messageList = Array.isArray(s.messages) ? s.messages : [];
                  const messageCount = messageList.length;

                  // Find snippet
                  const firstUserMessage = messageList.find((m) => m?.role === "user");
                  const lastMessage =
                    messageList.length > 0
                      ? messageList[messageList.length - 1]
                      : null;
                  const snippet =
                    (lastMessage && lastMessage.content) ||
                    (firstUserMessage && firstUserMessage.content) ||
                    "";

                  const hasPdf = messageList.some(
                    (m) =>
                      m?.attachment?.type === "pdf" || m?.file?.type === "pdf"
                  );
                  const hasImage = messageList.some(
                    (m) =>
                      (m?.attachment && m?.attachment?.type !== "pdf") ||
                      m?.image
                  );

                  return (
                    <div
                      key={s.id}
                      id={`drawer-session-${s.id}`}
                      onClick={() => {
                        onSelectSession(s.id);
                        onClose();
                      }}
                      className={`group relative flex items-center justify-between rounded-xl px-2.5 py-2 transition cursor-pointer touch-manipulation border ${
                        isSelected
                          ? "bg-indigo-600/90 text-white border-indigo-500/80 shadow-xs"
                          : "bg-slate-800/50 border-slate-800/70 text-slate-300 hover:bg-slate-800 hover:border-slate-700 hover:text-white"
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="flex items-center gap-1.5">
                          {hasPdf ? (
                            <FileText
                              className={`h-3 w-3 shrink-0 ${
                                isSelected ? "text-indigo-200" : "text-amber-400"
                              }`}
                            />
                          ) : hasImage ? (
                            <ImageIcon
                              className={`h-3 w-3 shrink-0 ${
                                isSelected ? "text-indigo-200" : "text-indigo-400"
                              }`}
                            />
                          ) : (
                            <MessageCircle
                              className={`h-3 w-3 shrink-0 ${
                                isSelected ? "text-indigo-200" : "text-slate-400"
                              }`}
                            />
                          )}
                          <p className="truncate text-xs font-medium">
                            {s.title || "Conversation"}
                          </p>
                        </div>

                        {snippet && (
                          <p
                            className={`mt-0.5 truncate text-[11px] ${
                              isSelected ? "text-indigo-100" : "text-slate-400"
                            }`}
                          >
                            {snippet}
                          </p>
                        )}

                        <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                          <span
                            className={
                              isSelected ? "text-indigo-200" : "text-slate-500"
                            }
                          >
                            {formatDate(s.updatedAt || s.createdAt)}
                          </span>
                          <span className="text-slate-600">•</span>
                          <span
                            className={
                              isSelected ? "text-indigo-200" : "text-slate-500"
                            }
                          >
                            {messageCount} {messageCount === 1 ? "msg" : "msgs"}
                          </span>
                        </div>
                      </div>

                      {/* Delete Action Button */}
                      <button
                        type="button"
                        id={`btn-delete-drawer-session-${s.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(s.id, e);
                        }}
                        className={`flex h-7 w-7 items-center justify-center rounded-lg transition touch-manipulation cursor-pointer shrink-0 ${
                          isSelected
                            ? "text-indigo-200 hover:bg-indigo-700 hover:text-white"
                            : "text-slate-500 hover:bg-rose-900/40 hover:text-rose-400"
                        }`}
                        title="Delete chat"
                        aria-label={`Delete conversation ${s.title || ""}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* BOTTOM AREA: Item 3. Sign In / Account + Item 4. Settings */}
          <div className="p-3 border-t border-slate-800/80 bg-slate-950/60 shrink-0 space-y-2">
            {/* Item 3: 👤 Sign In / Account */}
            {user ? (
              <button
                type="button"
                id="btn-drawer-account"
                onClick={() => {
                  onClose();
                  onOpenAccount();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-850/80 p-2.5 text-left transition hover:bg-slate-800 hover:border-slate-700 active:scale-98 touch-manipulation cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {user.picture ? (
                    <img
                      src={user.picture}
                      alt={user.name}
                      className="h-8 w-8 rounded-lg object-cover ring-1 ring-indigo-500/50 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white font-bold text-xs">
                      {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-100">
                      {user.name || "Account"}
                    </p>
                    <p className="truncate text-[10px] text-slate-400">
                      {user.email}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-500 shrink-0 ml-1" />
              </button>
            ) : (
              <button
                type="button"
                id="btn-drawer-signin"
                onClick={() => {
                  onClose();
                  onOpenAccount();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-800/60 p-2.5 text-left transition hover:bg-slate-800 hover:border-slate-700 active:scale-98 touch-manipulation cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-900/60 text-indigo-300 border border-indigo-700/50 shrink-0">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-100">
                      Sign In / Account
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Sync profile & progress
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-500 shrink-0" />
              </button>
            )}

            {/* Item 4: ⚙️ Settings */}
            <button
              type="button"
              id="btn-drawer-settings"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="flex w-full items-center justify-between rounded-xl border border-slate-800/90 bg-slate-850/60 p-2.5 text-left transition hover:bg-slate-800 hover:border-slate-700 active:scale-98 touch-manipulation cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300 border border-slate-700/60 shadow-xs">
                  <Settings className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-200">
                    Settings
                  </p>
                  <p className="truncate text-[10px] text-slate-400">
                    Preferences, Memory & AI
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-500 shrink-0 ml-1" />
            </button>

            {/* Optional PWA Install App Button */}
            {isInstallable && onInstallApp && (
              <button
                type="button"
                id="btn-drawer-install-app"
                onClick={() => {
                  onClose();
                  onInstallApp();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-indigo-500/40 bg-gradient-to-r from-indigo-900/40 to-slate-850/90 p-2.5 text-left transition hover:border-indigo-400/60 hover:from-indigo-900/60 active:scale-98 touch-manipulation cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600/40 text-indigo-300 border border-indigo-500/50 shadow-xs">
                    <Smartphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-indigo-200">
                      Install LUNA Z App
                    </p>
                    <p className="truncate text-[10px] text-indigo-300/70">
                      Add to Android Home Screen
                    </p>
                  </div>
                </div>
                <Download className="h-4 w-4 text-indigo-400 shrink-0 ml-1" />
              </button>
            )}
          </div>
        </aside>
      </div>
    );
  }
);

