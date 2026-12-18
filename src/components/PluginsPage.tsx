import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  ShieldCheck,
  AlertTriangle,
  Trash2,
  Loader2,
  FolderOpen,
  MapPin,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  X,
  Info,
  Clock,
  CircleDashed,
} from 'lucide-react';
import { AuthUser, PluginConnectionRecord, PluginVerificationStatus } from '../types';
import {
  LUNA_Z_PLUGINS,
  PLUGIN_CATEGORIES,
  PluginCategoryId,
  PluginDefinition,
} from '../utils/pluginCatalog';
import {
  connectGoogleWorkspacePlugin,
  connectThirdPartyOAuth,
  deleteEncryptedPluginApiKey,
  disconnectThirdPartyOAuth,
  disconnectWorkspacePlugin,
  executeNotionSearch,
  executeYouTubeSearch,
  fetchServerPluginStatus,
  hasGoogleWorkspaceScopes,
  launchGooglePickerWithAuth,
  listGoogleCalendarEvents,
  listGoogleTasks,
  PLUGINS_CHANGE_EVENT,
  saveEncryptedPluginApiKey,
  searchGmailMessages,
  searchGoogleDriveFiles,
  ServerPluginStatusResponse,
  subscribeUserPluginConnections,
  verifyPluginConnection,
} from '../utils/workspacePluginService';
import { PluginBrandLogo } from './PluginBrandLogo';

interface PluginsPageProps {
  user: AuthUser | null;
  initialPluginId?: string | null;
  onOpenMapsExplorer: () => void;
  onOpenAccountModal?: () => void;
  onPickedDriveFiles?: (
    files: Array<{ id: string; name: string; mimeType: string; url?: string }>
  ) => void;
}

export const PluginsPage: React.FC<PluginsPageProps> = React.memo(
  ({ user, initialPluginId, onOpenMapsExplorer, onOpenAccountModal, onPickedDriveFiles }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<PluginCategoryId>('all');
    const [statusFilter, setStatusFilter] = useState<'all' | 'connected' | 'not_connected'>('all');

    const [serverStatus, setServerStatus] = useState<ServerPluginStatusResponse | null>(null);
    const [firestoreRecords, setFirestoreRecords] = useState<
      Record<string, PluginConnectionRecord>
    >({});

    const [connectingId, setConnectingId] = useState<string | null>(null);
    const [verifyingId, setVerifyingId] = useState<string | null>(null);
    const [inspectorPluginId, setInspectorPluginId] = useState<string | null>(
      initialPluginId || null
    );
    const [apiKeyInput, setApiKeyInput] = useState('');
    const [liveTestPreview, setLiveTestPreview] = useState<string | null>(null);
    const [copiedCallback, setCopiedCallback] = useState(false);

    const [feedback, setFeedback] = useState<{
      type: 'success' | 'error' | 'info';
      message: string;
    } | null>(null);

    // Track per-plugin live verification failures cleanly
    const [runtimeErrors, setRuntimeErrors] = useState<Record<string, { status: PluginVerificationStatus; message: string }>>({});

    useEffect(() => {
      if (initialPluginId) {
        setInspectorPluginId(initialPluginId);
      }
    }, [initialPluginId]);

    const refreshStatus = useCallback(async () => {
      const status = await fetchServerPluginStatus();
      if (status) {
        setServerStatus(status);
      }
    }, []);

    useEffect(() => {
      void refreshStatus();
      const onPluginChange = () => void refreshStatus();
      window.addEventListener(PLUGINS_CHANGE_EVENT, onPluginChange);

      let unsubFirestore: (() => void) | null = null;
      if (user?.id) {
        unsubFirestore = subscribeUserPluginConnections(user.id, (records) => {
          setFirestoreRecords(records);
        });
      }

      return () => {
        window.removeEventListener(PLUGINS_CHANGE_EVENT, onPluginChange);
        if (unsubFirestore) unsubFirestore();
      };
    }, [user?.id, refreshStatus]);

    useEffect(() => {
      setApiKeyInput('');
      setLiveTestPreview(null);
    }, [inspectorPluginId]);

    const getEffectiveState = useCallback(
      (
        plugin: PluginDefinition
      ): {
        status: PluginVerificationStatus;
        accountLabel?: string;
        keyHint?: string;
        lastError?: string;
        lastVerifiedAt?: number;
      } => {
        if (connectingId === plugin.id) {
          return { status: 'connecting' };
        }

        const rtErr = runtimeErrors[plugin.id];
        const fsRec = firestoreRecords[plugin.id];

        if (plugin.authType === 'external_only') {
          return { status: 'external_only' };
        }

        if (plugin.authType === 'builtin') {
          if (rtErr && rtErr.status === 'verification_failed') {
            return { status: 'verification_failed', lastError: rtErr.message };
          }
          return { status: 'builtin', lastVerifiedAt: fsRec?.lastVerifiedAt };
        }

        if (rtErr && (rtErr.status === 'verification_failed' || rtErr.status === 'connection_expired')) {
          return {
            status: rtErr.status,
            accountLabel: fsRec?.accountLabel,
            lastError: rtErr.message,
          };
        }

        if (plugin.authType === 'google_oauth') {
          const activeNow = hasGoogleWorkspaceScopes(plugin.googleScopes);
          if (activeNow) {
            return {
              status: 'connected',
              accountLabel: fsRec?.accountLabel || user?.email || 'Google Account',
              lastVerifiedAt: fsRec?.lastVerifiedAt,
            };
          }
          if (fsRec?.status === 'connection_expired' || fsRec?.status === 'connected') {
            return {
              status: 'connection_expired',
              accountLabel: fsRec.accountLabel,
              lastError: 'Session expired. Reconnect to refresh Google authorization.',
            };
          }
          return { status: 'disconnected' };
        }

        if (plugin.authType === 'oauth3p' && plugin.oauthProviderId) {
          const st = serverStatus?.oauth3pStatus?.[plugin.oauthProviderId];
          if (st?.connected) {
            return {
              status: 'connected',
              accountLabel: st.accountLabel || 'OAuth Active',
              lastVerifiedAt: fsRec?.lastVerifiedAt,
            };
          }
          return { status: 'disconnected' };
        }

        if (plugin.authType === 'api_key') {
          const km = serverStatus?.apiKeys?.[plugin.id];
          if (km?.keyHint) {
            return {
              status: fsRec?.status === 'connection_expired' ? 'connection_expired' : 'connected',
              keyHint: km.keyHint,
              accountLabel: fsRec?.accountLabel || km.keyHint,
              lastVerifiedAt: fsRec?.lastVerifiedAt,
              lastError: fsRec?.lastError || undefined,
            };
          }
          return { status: 'disconnected' };
        }

        return { status: 'disconnected' };
      },
      [connectingId, runtimeErrors, firestoreRecords, serverStatus, user?.email]
    );

    const filteredPlugins = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return LUNA_Z_PLUGINS.filter((p) => {
        if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
        const eff = getEffectiveState(p).status;
        if (statusFilter === 'connected' && eff !== 'connected' && eff !== 'builtin') return false;
        if (statusFilter === 'not_connected' && (eff === 'connected' || eff === 'builtin')) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.shortLine.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q) ||
          p.keywords.some((k) => k.toLowerCase().includes(q))
        );
      });
    }, [searchQuery, selectedCategory, statusFilter, getEffectiveState]);

    const showFeedback = (type: 'success' | 'error' | 'info', message: string) => {
      setFeedback({ type, message });
      window.setTimeout(() => {
        setFeedback((curr) => (curr?.message === message ? null : curr));
      }, 5500);
    };

    const handleVerifyPlugin = async (plugin: PluginDefinition) => {
      setVerifyingId(plugin.id);
      try {
        const res = await verifyPluginConnection(plugin.id, user?.id);
        if (res.status === 'connected' || res.status === 'builtin') {
          setRuntimeErrors((prev) => {
            const copy = { ...prev };
            delete copy[plugin.id];
            return copy;
          });
          showFeedback(
            'success',
            `${plugin.name} verified live (${res.accountLabel || 'Active'}).`
          );
        } else {
          setRuntimeErrors((prev) => ({
            ...prev,
            [plugin.id]: {
              status: res.status,
              message: res.error || 'Verification failed.',
            },
          }));
          showFeedback('error', res.error || `${plugin.name} verification failed.`);
        }
        await refreshStatus();
      } catch (err: any) {
        const msg = err?.message || `Unable to verify ${plugin.name}.`;
        setRuntimeErrors((prev) => ({
          ...prev,
          [plugin.id]: { status: 'verification_failed', message: msg },
        }));
        showFeedback('error', msg);
      } finally {
        setVerifyingId(null);
      }
    };

    const handleConnectPlugin = async (plugin: PluginDefinition) => {
      if (plugin.authType === 'api_key') {
        setInspectorPluginId(plugin.id);
        return;
      }

      setConnectingId(plugin.id);
      setFeedback(null);
      try {
        if (plugin.authType === 'google_oauth') {
          const res = await connectGoogleWorkspacePlugin(plugin.id, plugin.googleScopes);
          setRuntimeErrors((prev) => {
            const copy = { ...prev };
            delete copy[plugin.id];
            return copy;
          });
          showFeedback('success', `${plugin.name} connected & verified (${res.email}).`);
        } else if (plugin.authType === 'oauth3p' && plugin.oauthProviderId) {
          await connectThirdPartyOAuth(plugin.oauthProviderId, user?.id);
          setRuntimeErrors((prev) => {
            const copy = { ...prev };
            delete copy[plugin.id];
            return copy;
          });
          showFeedback('success', `${plugin.name} authorized and verified.`);
        }
        await refreshStatus();
      } catch (err: any) {
        const msg = err?.message || `Unable to connect ${plugin.name}.`;
        setRuntimeErrors((prev) => ({
          ...prev,
          [plugin.id]: { status: 'verification_failed', message: msg },
        }));
        showFeedback('error', msg);
      } finally {
        setConnectingId(null);
      }
    };

    const handleDisconnectPlugin = async (plugin: PluginDefinition) => {
      setConnectingId(plugin.id);
      setFeedback(null);
      try {
        if (plugin.authType === 'google_oauth') {
          await disconnectWorkspacePlugin(plugin.id, user?.id);
        } else if (plugin.authType === 'oauth3p' && plugin.oauthProviderId) {
          await disconnectThirdPartyOAuth(plugin.oauthProviderId, user?.id);
        } else if (plugin.authType === 'api_key') {
          await deleteEncryptedPluginApiKey(plugin.id, user?.id);
        }
        setRuntimeErrors((prev) => {
          const copy = { ...prev };
          delete copy[plugin.id];
          return copy;
        });
        showFeedback('info', `${plugin.name} disconnected.`);
        await refreshStatus();
      } catch (err: any) {
        showFeedback('error', err?.message || `Failed to disconnect ${plugin.name}.`);
      } finally {
        setConnectingId(null);
      }
    };

    const handleSaveApiKey = async (e: React.FormEvent, plugin: PluginDefinition) => {
      e.preventDefault();
      if (!apiKeyInput.trim()) return;
      if (!user) {
        showFeedback('error', 'Sign in with Google first so encrypted keys stay isolated per account.');
        if (onOpenAccountModal) onOpenAccountModal();
        return;
      }

      setConnectingId(plugin.id);
      setFeedback(null);
      try {
        const res = await saveEncryptedPluginApiKey(plugin.id, apiKeyInput.trim(), user.id);
        setApiKeyInput('');
        setRuntimeErrors((prev) => {
          const copy = { ...prev };
          delete copy[plugin.id];
          return copy;
        });
        showFeedback('success', `${plugin.name} verified live and stored encrypted (${res.keyHint}).`);
        await refreshStatus();
      } catch (err: any) {
        const msg = err?.message || 'Verification failed for API key.';
        setRuntimeErrors((prev) => ({
          ...prev,
          [plugin.id]: { status: 'verification_failed', message: msg },
        }));
        showFeedback('error', msg);
      } finally {
        setConnectingId(null);
      }
    };

    const handleLiveActionTest = async (plugin: PluginDefinition) => {
      setVerifyingId(plugin.id);
      setLiveTestPreview(null);
      try {
        if (plugin.id === 'google_picker') {
          const picked = await launchGooglePickerWithAuth();
          if (picked.length > 0) {
            setLiveTestPreview(`Selected: ${picked.map((f) => f.name).join(', ')}`);
            onPickedDriveFiles?.(picked);
          } else {
            setLiveTestPreview('Picker closed without selection.');
          }
        } else if (plugin.id === 'google_drive') {
          const files = await searchGoogleDriveFiles('');
          setLiveTestPreview(
            files.length > 0
              ? files.slice(0, 5).map((f) => `• ${f.name}`).join('\n')
              : 'Drive verified — no files in query.'
          );
        } else if (plugin.id === 'gmail') {
          const msgs = await searchGmailMessages('');
          setLiveTestPreview(
            msgs.length > 0
              ? msgs.slice(0, 4).map((m) => `• ${m.subject}`).join('\n')
              : 'Gmail verified — inbox empty.'
          );
        } else if (plugin.id === 'google_calendar') {
          const evs = await listGoogleCalendarEvents();
          setLiveTestPreview(
            evs.length > 0
              ? evs.slice(0, 4).map((e) => `• ${e.summary} (${e.start})`).join('\n')
              : 'Calendar verified — no upcoming events.'
          );
        } else if (plugin.id === 'google_tasks') {
          const tasks = await listGoogleTasks();
          setLiveTestPreview(
            tasks.length > 0
              ? tasks.slice(0, 5).map((t) => `• ${t.title}`).join('\n')
              : 'Google Tasks verified — no pending tasks.'
          );
        } else if (plugin.id === 'notion_api') {
          const pages = await executeNotionSearch('');
          setLiveTestPreview(
            pages.length > 0
              ? pages.slice(0, 5).map((p) => `• ${p.title} (${p.objectType})`).join('\n')
              : 'Notion verified — share pages with your integration to search them.'
          );
        } else if (plugin.id === 'youtube_data_api') {
          const vids = await executeYouTubeSearch('AI productivity');
          setLiveTestPreview(
            vids.length > 0
              ? vids.slice(0, 4).map((v) => `• ${v.title} — ${v.channelTitle}`).join('\n')
              : 'YouTube Data API v3 verified.'
          );
        }
      } catch (err: any) {
        showFeedback('error', err?.message || 'Test request failed.');
      } finally {
        setVerifyingId(null);
      }
    };

    const renderStatusLabel = (status: PluginVerificationStatus) => {
      switch (status) {
        case 'connected':
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Connected</span>
            </span>
          );
        case 'connecting':
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400">
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              <span>Connecting</span>
            </span>
          );
        case 'builtin':
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-400">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Built-in</span>
            </span>
          );
        case 'verification_failed':
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>Verification Failed</span>
            </span>
          );
        case 'connection_expired':
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Connection Expired</span>
            </span>
          );
        case 'external_only':
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span>External Only</span>
            </span>
          );
        default:
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <CircleDashed className="h-3.5 w-3.5 shrink-0" />
              <span>Not Connected</span>
            </span>
          );
      }
    };

    const inspectedPlugin = inspectorPluginId
      ? LUNA_Z_PLUGINS.find((p) => p.id === inspectorPluginId) || null
      : null;
    const inspectedState = inspectedPlugin ? getEffectiveState(inspectedPlugin) : null;
    const callbackUrlDisplay =
      typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback';

    return (
      <div className="flex flex-1 flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        {/* Control Room Top Bar */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3.5 sm:px-6 shrink-0">
          <div className="mx-auto max-w-6xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight uppercase text-slate-900 dark:text-white">
                Plugins & Integrations
              </h1>

              <div className="flex items-center gap-2">
                <div className="relative flex-1 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search plugins..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  aria-label="Filter by status"
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-sky-500 focus:outline-none"
                >
                  <option value="all">All Status</option>
                  <option value="connected">Connected</option>
                  <option value="not_connected">Not Connected</option>
                </select>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {PLUGIN_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-sky-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Feedback Banner */}
        {feedback && (
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 pt-3 shrink-0">
            <div
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : feedback.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                  : 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
              }`}
            >
              <Info className="h-4 w-4 shrink-0" />
              <span className="flex-1">{feedback.message}</span>
            </div>
          </div>
        )}

        {/* Responsive Grid */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 pb-24 md:pb-8">
          <div className="mx-auto max-w-6xl">
            {filteredPlugins.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500">
                <p className="text-sm font-semibold">No integrations matched your filter</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredPlugins.map((plugin) => {
                  const eff = getEffectiveState(plugin);
                  const isVerifying = verifyingId === plugin.id;
                  const isConnecting = connectingId === plugin.id;
                  const isConnected = eff.status === 'connected';
                  const isBuiltin = eff.status === 'builtin';

                  return (
                    <div
                      key={plugin.id}
                      onClick={() => setInspectorPluginId(plugin.id)}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 transition hover:border-sky-400/70 dark:hover:border-sky-600/70 cursor-pointer"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <PluginBrandLogo pluginId={plugin.id} size={40} />
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                {plugin.name}
                              </h3>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {plugin.categoryLabel} · {plugin.pricingTier}
                              </p>
                            </div>
                          </div>
                        </div>

                        <p className="mt-3 text-xs leading-snug text-slate-600 dark:text-slate-300 line-clamp-1">
                          {plugin.shortLine}
                        </p>

                        {eff.lastError && (eff.status === 'verification_failed' || eff.status === 'connection_expired') && (
                          <p className="mt-1.5 text-[11px] text-rose-600 dark:text-rose-400 line-clamp-1">
                            {eff.lastError}
                          </p>
                        )}
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                        {renderStatusLabel(eff.status)}

                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {plugin.id === 'google_maps' && (
                            <button
                              type="button"
                              onClick={onOpenMapsExplorer}
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-700 cursor-pointer"
                            >
                              <MapPin className="h-3 w-3" />
                              <span>Open</span>
                            </button>
                          )}

                          {plugin.authType === 'external_only' && plugin.externalLaunchUrl && (
                            <a
                              href={plugin.externalLaunchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400"
                            >
                              <span>Open</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}

                          {(isConnected || isBuiltin) && (
                            <button
                              type="button"
                              disabled={isVerifying}
                              onClick={() => void handleVerifyPlugin(plugin)}
                              title="Verify live connection"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 disabled:opacity-50 cursor-pointer"
                            >
                              <RefreshCw className={`h-3 w-3 ${isVerifying ? 'animate-spin' : ''}`} />
                              <span>Verify</span>
                            </button>
                          )}

                          {isConnected && (
                            <button
                              type="button"
                              disabled={isConnecting}
                              onClick={() => void handleDisconnectPlugin(plugin)}
                              title="Disconnect integration"
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span className="hidden xl:inline">Disconnect</span>
                            </button>
                          )}

                          {!isConnected && !isBuiltin && plugin.authType !== 'external_only' && (
                            <button
                              type="button"
                              disabled={isConnecting}
                              onClick={() => void handleConnectPlugin(plugin)}
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                            >
                              {isConnecting && <Loader2 className="h-3 w-3 animate-spin" />}
                              <span>
                                {eff.status === 'verification_failed' || eff.status === 'connection_expired'
                                  ? 'Retry'
                                  : 'Connect'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Focused Inspector Drawer / Authorization Modal */}
        {inspectedPlugin && inspectedState && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setInspectorPluginId(null)}
          >
            <div
              className="flex h-full w-full max-w-md flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-l border-slate-200 dark:border-slate-800 shadow-2xl overflow-y-auto p-5 space-y-4 animate-fadeIn"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PluginBrandLogo pluginId={inspectedPlugin.id} size={44} />
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {inspectedPlugin.name}
                    </h2>
                    <div className="mt-0.5 flex items-center gap-2">
                      {renderStatusLabel(inspectedState.status)}
                      {inspectedState.accountLabel && (
                        <span className="text-[11px] text-slate-500 truncate max-w-[160px]">
                          · {inspectedState.accountLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectorPluginId(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close inspector"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {inspectedPlugin.description}
              </p>

              {inspectedPlugin.ageRequirement && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{inspectedPlugin.ageRequirement}</span>
                </div>
              )}

              {inspectedState.lastError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{inspectedState.lastError}</span>
                </div>
              )}

              {/* Google OAuth Inspector */}
              {inspectedPlugin.authType === 'google_oauth' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    {inspectedState.status !== 'connected' ? (
                      <button
                        type="button"
                        disabled={connectingId === inspectedPlugin.id}
                        onClick={() => void handleConnectPlugin(inspectedPlugin)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                      >
                        {connectingId === inspectedPlugin.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Connect via Google OAuth</span>
                      </button>
                    ) : (
                      <>
                        {inspectedPlugin.id === 'google_picker' ? (
                          <button
                            type="button"
                            onClick={() => void handleLiveActionTest(inspectedPlugin)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                            <span>Open Google Picker</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleLiveActionTest(inspectedPlugin)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Test Live Read</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleVerifyPlugin(inspectedPlugin)}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold cursor-pointer"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDisconnectPlugin(inspectedPlugin)}
                          className="rounded-xl border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-pointer"
                        >
                          Disconnect
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* 3P OAuth Inspector */}
              {inspectedPlugin.authType === 'oauth3p' && inspectedPlugin.oauthProviderId && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3.5 space-y-2.5">
                  {!serverStatus?.oauthProvidersConfigured?.[inspectedPlugin.oauthProviderId] && (
                    <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-2.5 text-[11px] text-amber-800 dark:text-amber-200 space-y-1.5">
                      <p className="font-semibold">Server OAuth Redirect URI</p>
                      <div className="flex items-center gap-1.5 rounded bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 px-2 py-1 font-mono text-[10px]">
                        <span className="truncate flex-1">{callbackUrlDisplay}</span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(callbackUrlDisplay);
                            setCopiedCallback(true);
                            setTimeout(() => setCopiedCallback(false), 2000);
                          }}
                          className="text-sky-600 cursor-pointer"
                        >
                          {copiedCallback ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {inspectedState.status !== 'connected' ? (
                      <button
                        type="button"
                        disabled={connectingId === inspectedPlugin.id}
                        onClick={() => void handleConnectPlugin(inspectedPlugin)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                      >
                        <span>Connect {inspectedPlugin.shortName}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleVerifyPlugin(inspectedPlugin)}
                          className="flex-1 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                        >
                          Verify Connection
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDisconnectPlugin(inspectedPlugin)}
                          className="rounded-xl border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-600 cursor-pointer"
                        >
                          Disconnect
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* API Key Inspector (AES-256-GCM Server Encrypted) */}
              {inspectedPlugin.authType === 'api_key' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      Server-Encrypted API Key
                    </span>
                    {inspectedState.keyHint && (
                      <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                        {inspectedState.keyHint}
                      </span>
                    )}
                  </div>

                  <form onSubmit={(e) => void handleSaveApiKey(e, inspectedPlugin)} className="space-y-2">
                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder={`Paste ${inspectedPlugin.shortName} API Key...`}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs focus:border-sky-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={!apiKeyInput.trim() || connectingId === inspectedPlugin.id}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>
                          {inspectedState.keyHint ? 'Update & Verify' : 'Verify & Connect'}
                        </span>
                      </button>

                      {inspectedState.keyHint && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleVerifyPlugin(inspectedPlugin)}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDisconnectPlugin(inspectedPlugin)}
                            className="rounded-xl border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-600 cursor-pointer"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </form>

                  {(inspectedPlugin.id === 'notion_api' || inspectedPlugin.id === 'youtube_data_api') &&
                    inspectedState.status === 'connected' && (
                      <button
                        type="button"
                        onClick={() => void handleLiveActionTest(inspectedPlugin)}
                        className="w-full rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 cursor-pointer"
                      >
                        Run Live Search Test
                      </button>
                    )}
                </div>
              )}

              {liveTestPreview && (
                <div className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 p-3 text-[11px] whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                  {liveTestPreview}
                </div>
              )}

              {/* Honest Permissions & API Availability */}
              <div className="space-y-2 text-xs">
                <p className="font-bold text-slate-900 dark:text-white">Least-Privilege Scope</p>
                <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                  {inspectedPlugin.permissionsSummary.map((item, idx) => (
                    <li key={idx}>• {item}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">API Status:</strong>{' '}
                  {inspectedPlugin.apiAvailabilityNote}
                </p>
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">Plan / Quotas:</strong>{' '}
                  {inspectedPlugin.freeAvailability}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <a
                  href={inspectedPlugin.docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
                >
                  <span>Official Documentation</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                {inspectedPlugin.externalLaunchUrl && (
                  <a
                    href={inspectedPlugin.externalLaunchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <span>Open Service</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);
