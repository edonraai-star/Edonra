import React, { useState, useMemo } from "react";
import { ChatSession, Message } from "../types";
import {
  X,
  MessageSquare,
  Trash2,
  Plus,
  Search,
  Clock,
  ArrowLeft,
  Settings,
} from "lucide-react";

// Helper to generate clean, short topic-focused titles (2-6 words)
function getCleanTopicTitle(title?: string, messages?: Message[]): string {
  let raw = title || "";
  if (!raw && messages && messages.length > 0) {
    const firstUser = messages.find((m) => m?.role === "user");
    raw = firstUser?.content || "Conversation";
  }
  const lower = raw.toLowerCase().trim();

  if (lower.includes("magnetic")) return "Magnetism — Magnetic Force";
  if (lower.includes("physics backlog") || (lower.includes("physics") && lower.includes("backlog"))) return "Physics Backlog Plan";
  if (lower.includes("inheritance") || lower.includes("genetics")) return "Biology — Genetics";
  if (lower.includes("board") || lower.includes("preparation")) return "Physics Board Preparation";

  let cleaned = raw
    .replace(/^(please\s+)?(explain|how (can I|do I|to)|what is|tell me about|give me|write|solve)\s+/i, "")
    .replace(/[?.!]+$/, "")
    .trim();

  const words = cleaned.split(/\s+/);
  if (words.length > 6 || cleaned.length > 35) {
    cleaned = words.slice(0, 6).join(" ");
  }
  return cleaned || "Conversation";
}

interface HistorySidebarProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
  onNewChat: () => void;
  onOpenSettings?: () => void;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = React.memo(
  ({
    isOpen,
    onClose,
    sessions = [],
    currentSessionId,
    onSelectSession,
    onDeleteSession,
    onNewChat,
    onOpenSettings,
  }) => {
    const [searchQuery, setSearchQuery] = useState("");

    if (!isOpen) return null;

    // Safe relative date formatting that never throws on invalid dates
    const formatDate = (ts?: number | string | Date): string => {
      if (!ts) return "Recently";
      try {
        const date = new Date(ts);
        if (isNaN(date.getTime())) return "Recently";
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0 && now.getDate() === date.getDate()) {
          return "Today";
        }
        if (diffDays <= 1) {
          return "Yesterday";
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

    // Safely sanitized list of sessions
    const safeSessions = Array.isArray(sessions)
      ? sessions.filter((s): s is ChatSession => Boolean(s && s.id))
      : [];

    // Filter sessions by search query with complete null safety
    const filteredSessions = useMemo(() => {
      try {
        const q = searchQuery.toLowerCase().trim();
        if (!q) return safeSessions;

        return safeSessions.filter((s) => {
          if (!s) return false;
          const cleanTitle = getCleanTopicTitle(s.title, s.messages);
          if (cleanTitle.toLowerCase().includes(q)) {
            return true;
          }
          if (Array.isArray(s.messages)) {
            return s.messages.some(
              (m) =>
                m &&
                typeof m.content === "string" &&
                m.content.toLowerCase().includes(q)
            );
          }
          return false;
        });
      } catch (err) {
        console.error("Error filtering chat history sessions:", err);
        return safeSessions;
      }
    }, [safeSessions, searchQuery]);

    return (
      <div
        id="history-sidebar-overlay"
        className="fixed inset-0 z-50 flex overflow-hidden"
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-200"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Slide-over panel */}
        <aside
          id="history-sidebar-panel"
          aria-label="Chat History"
          className="relative z-10 flex h-full w-full max-w-sm flex-col bg-white shadow-2xl border-r border-slate-200/80"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200/90 px-3.5 py-3 select-none bg-slate-50/80">
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="btn-back-from-history"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition touch-manipulation active:scale-95 cursor-pointer"
                title="Back to chat"
                aria-label="Back to chat"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-100 text-indigo-700">
                  <MessageSquare className="h-3.5 w-3.5" />
                </div>
                <h2 className="font-bold text-slate-900 text-sm">
                  Chat History
                </h2>
              </div>
              <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                {safeSessions.length}
              </span>
            </div>

            <button
              type="button"
              id="btn-close-history"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition touch-manipulation active:scale-95 cursor-pointer"
              title="Close history"
              aria-label="Close history"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Action Bar: New Chat Button & Search */}
          <div className="p-3 border-b border-slate-100 space-y-2 bg-white">
            <button
              type="button"
              id="btn-sidebar-new-chat"
              onClick={() => {
                onNewChat();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-98 touch-manipulation cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Start New Chat</span>
            </button>

            {/* Search filter if there are multiple sessions */}
            {safeSessions.length > 2 && (
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Conversations List - Minimal ChatGPT Style Rows */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 overscroll-contain bg-slate-50/50">
            {safeSessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-4 text-center select-none">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 shadow-2xs">
                  <Clock className="h-6 w-6" />
                </div>
                <p className="text-xs font-bold text-slate-800">
                  No saved conversations yet
                </p>
                <p className="mt-1 text-[11px] text-slate-500 max-w-[220px] leading-relaxed">
                  When you chat with EDONRA, your conversations will be automatically saved here.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 active:scale-95 transition cursor-pointer"
                >
                  Return to Chat
                </button>
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 select-none">
                No chats match &ldquo;{searchQuery}&rdquo;
              </div>
            ) : (
              filteredSessions.map((s) => {
                const isSelected = s.id === currentSessionId;
                const displayTitle = getCleanTopicTitle(s.title, s.messages);
                const displayDate = formatDate(s.updatedAt || s.createdAt);

                return (
                  <div
                    key={s.id}
                    id={`session-item-${s.id}`}
                    onClick={() => {
                      onSelectSession(s.id);
                      onClose();
                    }}
                    className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-left transition cursor-pointer touch-manipulation ${
                      isSelected
                        ? "bg-indigo-50 text-indigo-900 border border-indigo-200/80 shadow-2xs font-medium"
                        : "bg-white hover:bg-slate-50 text-slate-800 border border-transparent hover:border-slate-200/60"
                    }`}
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <p className="truncate text-xs font-medium text-slate-800">
                        {displayTitle}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {displayDate}
                      </p>
                    </div>

                    {/* Delete button */}
                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        id={`btn-delete-session-${s.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(s.id, e);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition opacity-70 hover:opacity-100 touch-manipulation cursor-pointer"
                        title="Delete chat"
                        aria-label={`Delete conversation ${displayTitle}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer with Settings Quick Action */}
          {onOpenSettings && (
            <div className="border-t border-slate-200/80 p-2.5 bg-slate-50/90 select-none">
              <button
                type="button"
                id="btn-sidebar-settings"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white hover:text-slate-900 transition border border-transparent hover:border-slate-200 shadow-2xs touch-manipulation active:scale-98 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-200/80 text-slate-600">
                    <Settings className="h-4 w-4" />
                  </div>
                  <span>Settings & Preferences</span>
                </div>
              </button>
            </div>
          )}
        </aside>
      </div>
    );
  }
);
