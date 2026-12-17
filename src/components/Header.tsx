import React from "react";
import { Menu, Plus, Mic, Sparkles } from "lucide-react";

interface HeaderProps {
  onToggleMenu: () => void;
  onNewChat: () => void;
  onOpenVoice?: () => void;
}

export const Header: React.FC<HeaderProps> = React.memo(
  ({ onToggleMenu, onNewChat }) => {
    return (
      <header
        id="edonra-header"
        className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-3 py-2.5 sm:px-6 sm:py-3 backdrop-blur-md transition-all select-none"
      >
        {/* Left: Hamburger menu icon (☰) */}
        <button
          type="button"
          id="btn-hamburger-menu"
          onClick={onToggleMenu}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition active:scale-95 touch-manipulation cursor-pointer border border-slate-200/80 bg-white shadow-2xs"
          title="Open Menu"
          aria-label="Open Menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2">
          {/* New Chat button */}
          <button
            type="button"
            id="btn-new-chat"
            onClick={onNewChat}
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95 touch-manipulation cursor-pointer"
            title="Start a new chat"
            aria-label="Start a new chat"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New Chat</span>
          </button>
        </div>
      </header>
    );
  }
);

