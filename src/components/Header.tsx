import React from 'react';
import {
  MessageSquare,
  Sparkles,
  Plug,
  Clock,
  Settings,
  Plus,
  Sun,
  Moon,
  User as UserIcon,
} from 'lucide-react';
import { LunaZLogo } from './AidoLogo';
import { AuthUser } from '../types';
import { AppThemeMode } from '../utils/userSettingsService';

export type MainNavView = 'chat' | 'tools' | 'plugins' | 'history' | 'settings';

interface HeaderProps {
  activeView: MainNavView;
  onSelectView: (view: MainNavView) => void;
  onNewChat: () => void;
  theme: AppThemeMode;
  onToggleTheme: () => void;
  user: AuthUser | null;
  onOpenAccount: () => void;
}

const NAV_ITEMS: Array<{
  id: MainNavView;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'tools', label: 'AI Tools', icon: Sparkles },
  { id: 'plugins', label: 'Plugins', icon: Plug },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Header: React.FC<HeaderProps> = React.memo(
  ({
    activeView,
    onSelectView,
    onNewChat,
    theme,
    onToggleTheme,
    user,
    onOpenAccount,
  }) => {
    return (
      <>
        {/* Top Desktop & Mobile Header (3 Clean Zones) */}
        <header
          id="lunaz-header"
          className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-slate-950/95 px-3 py-2 sm:px-6 sm:py-2.5 backdrop-blur-md select-none shrink-0"
        >
          {/* Left Zone: LUNA Z Logo & Wordmark */}
          <button
            type="button"
            onClick={() => onSelectView('chat')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <LunaZLogo size="sm" variant="indigo" withGlow={false} />
            <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white group-hover:text-sky-500 transition-colors">
              LUNA Z
            </span>
          </button>

          {/* Center Zone: 5 Clean Navigation Tabs (Desktop md+) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-sky-50 dark:bg-sky-950/80 text-sky-600 dark:text-sky-300 border border-sky-200 dark:border-sky-800'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Zone: Theme Toggle + Account + Primary New Chat CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-sky-400 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-sky-600" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              title={user ? user.name : 'Account & Sign In'}
              aria-label="Account"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
            >
              {user?.picture ? (
                <img
                  src={user.picture}
                  alt={user.name}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserIcon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              id="btn-new-chat"
              onClick={() => {
                onNewChat();
                onSelectView('chat');
              }}
              className="flex h-8 sm:h-9 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 text-xs font-bold text-white shadow-xs transition hover:bg-sky-700 active:scale-95 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>New Chat</span>
            </button>
          </div>
        </header>

        {/* Mobile Bottom Navigation Bar (Android-first < md) */}
        <nav
          aria-label="Mobile Bottom Navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md safe-bottom"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-semibold transition touch-manipulation cursor-pointer ${
                  isActive
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </>
    );
  }
);
