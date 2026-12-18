import React from 'react';
import { X } from 'lucide-react';
import { AuthUser } from '../types';
import { PluginsPage } from './PluginsPage';

interface LunaZPluginsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  initialPluginId?: string | null;
  onOpenMapsExplorer: () => void;
  onPickedDriveFiles?: (
    files: Array<{ id: string; name: string; mimeType: string; url?: string }>
  ) => void;
  onOpenAccountModal?: () => void;
}

export const LunaZPluginsModal: React.FC<LunaZPluginsModalProps> = React.memo(
  ({
    isOpen,
    onClose,
    user,
    initialPluginId,
    onOpenMapsExplorer,
    onPickedDriveFiles,
    onOpenAccountModal,
  }) => {
    if (!isOpen) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-0 sm:p-4">
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          onClick={onClose}
          aria-hidden="true"
        />
        <div
          role="dialog"
          aria-modal="true"
          className="relative z-10 flex h-full w-full flex-col overflow-hidden bg-white dark:bg-slate-950 sm:h-[90vh] sm:max-w-6xl sm:rounded-2xl sm:border sm:border-slate-200 dark:sm:border-slate-800 shadow-2xl"
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            aria-label="Close Plugins"
          >
            <X className="h-4 w-4" />
          </button>

          <PluginsPage
            user={user}
            initialPluginId={initialPluginId}
            onOpenMapsExplorer={() => {
              onClose();
              onOpenMapsExplorer();
            }}
            onOpenAccountModal={onOpenAccountModal}
            onPickedDriveFiles={(files) => {
              onPickedDriveFiles?.(files);
              if (files.length > 0) onClose();
            }}
          />
        </div>
      </div>
    );
  }
);
