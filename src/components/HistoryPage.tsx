import React, { useMemo, useState } from 'react';
import {
  Clock,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
  ArrowRight,
} from 'lucide-react';
import { ChatSession, Message } from '../types';

function getCleanTopicTitle(title?: string, messages?: Message[]): string {
  let raw = title || '';
  if (!raw && messages && messages.length > 0) {
    const firstUser = messages.find((m) => m?.role === 'user');
    raw = firstUser?.content || 'Conversation';
  }
  const cleaned = raw
    .replace(/^(please\s+)?(explain|how (can I|do I|to)|what is|tell me about|give me|write|solve)\s+/i, '')
    .replace(/[?.!]+$/, '')
    .trim();

  const words = cleaned.split(/\s+/);
  if (words.length > 8 || cleaned.length > 48) {
    return words.slice(0, 8).join(' ') + '...';
  }
  return cleaned || 'Conversation';
}

function formatDate(ts?: number | string | Date): string {
  if (!ts) return 'Recently';
  try {
    const date = new Date(ts);
    if (isNaN(date.getTime())) return 'Recently';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0 && now.getDate() === date.getDate()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    if (diffDays <= 1) return 'Yesterday';
    if (diffDays < 7) return date.toLocaleDateString([], { weekday: 'short' });
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return 'Recently';
  }
}

interface HistoryPageProps {
  sessions: ChatSession[];
  currentSessionId: string | null;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
  onNewChat: () => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  sessions = [],
  currentSessionId,
  onSelectSession,
  onDeleteSession,
  onNewChat,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const safeSessions = useMemo(
    () => (Array.isArray(sessions) ? sessions.filter((s): s is ChatSession => Boolean(s && s.id)) : []),
    [sessions]
  );

  const filteredSessions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return safeSessions;
    return safeSessions.filter((s) => {
      const title = getCleanTopicTitle(s.title, s.messages).toLowerCase();
      if (title.includes(q)) return true;
      return (
        Array.isArray(s.messages) &&
        s.messages.some((m) => typeof m?.content === 'string' && m.content.toLowerCase().includes(q))
      );
    });
  }, [safeSessions, searchQuery]);

  return (
    <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 pb-20 md:pb-8 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Chat History
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {safeSessions.length} saved {safeSessions.length === 1 ? 'conversation' : 'conversations'} synced to your account
            </p>
          </div>
          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-sky-700 active:scale-95 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Chat</span>
          </button>
        </div>

        {safeSessions.length > 0 && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search past chats..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-2.5 pl-9 pr-9 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {safeSessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 px-4 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
              <Clock className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              No saved conversations yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
              Start chatting with LUNA Z and your threads will appear here automatically.
            </p>
            <button
              type="button"
              onClick={onNewChat}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
            >
              <span>Open Chat</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-10 text-center text-xs text-slate-400">
            No conversations matched &ldquo;{searchQuery}&rdquo;
          </div>
        ) : (
          <div className="space-y-2">
            {filteredSessions.map((s) => {
              const isSelected = s.id === currentSessionId;
              const displayTitle = getCleanTopicTitle(s.title, s.messages);
              const displayDate = formatDate(s.updatedAt || s.createdAt);
              const msgCount = Array.isArray(s.messages) ? s.messages.length : 0;

              return (
                <div
                  key={s.id}
                  onClick={() => onSelectSession(s.id)}
                  className={`group flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition cursor-pointer ${
                    isSelected
                      ? 'border-sky-400 bg-sky-50/70 dark:border-sky-700 dark:bg-sky-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-sky-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      <MessageSquare className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        {displayTitle}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {displayDate} • {msgCount} {msgCount === 1 ? 'message' : 'messages'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(s.id, e);
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 transition cursor-pointer"
                    title="Delete chat"
                    aria-label={`Delete conversation ${displayTitle}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
