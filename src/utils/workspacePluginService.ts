import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
} from 'firebase/firestore';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { auth, db } from '../firebase';
import { PluginConnectionRecord, PluginVerificationStatus } from '../types';
import { getPluginById, LUNA_Z_PLUGINS } from './pluginCatalog';
import { handleFirestoreError, OperationType } from './historyService';
import { AUTH_CHANGE_EVENT, formatFirebaseUser, saveAuthenticatedUser } from './authService';
import { openGoogleDrivePicker, PickedDriveFile } from './googlePickerService';

export const PLUGINS_CHANGE_EVENT = 'luna_z_plugins_changed';

// Strict in-memory Google Workspace OAuth access token & granted scopes.
// NEVER stored in localStorage, sessionStorage, or Firestore.
let workspaceAccessToken: string | null = null;
let workspaceGrantedScopes: Set<string> = new Set();
let workspaceAccountEmail: string | null = null;
let isWorkspacePopupActive = false;

export interface ServerPluginStatusResponse {
  callbackUrl: string;
  appUrl: string;
  oauthProvidersConfigured: {
    canva: boolean;
    dropbox: boolean;
  };
  oauth3pStatus: Record<
    string,
    { connected: boolean; accountLabel?: string; scope?: string; expiresAt?: number }
  >;
  apiKeys: Record<string, { pluginId: string; keyHint: string; updatedAt: number }>;
  usage: Record<string, { requestsToday: number; requestsTotal: number; lastUsedDate: string }>;
  authenticatedUid: string | null;
}

const LOCAL_METADATA_CACHE_PREFIX = 'luna_z_plugin_meta_';

function getTodayDateString(): string {
  return new Date().toISOString().split('T')[0];
}

function getLocalMetadataCache(userId?: string | null): Record<string, PluginConnectionRecord> {
  if (!userId) return {};
  try {
    const raw = localStorage.getItem(`${LOCAL_METADATA_CACHE_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalMetadataCache(
  userId: string | null | undefined,
  records: Record<string, PluginConnectionRecord>
): void {
  if (!userId) return;
  try {
    localStorage.setItem(`${LOCAL_METADATA_CACHE_PREFIX}${userId}`, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearWorkspaceTokenMemory(): void {
  workspaceAccessToken = null;
  workspaceGrantedScopes = new Set();
  workspaceAccountEmail = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PLUGINS_CHANGE_EVENT));
  }
}

onAuthStateChanged(auth, (fbUser) => {
  if (!fbUser) {
    clearWorkspaceTokenMemory();
  }
});

export function getWorkspaceAccessToken(): string | null {
  return workspaceAccessToken;
}

export function getWorkspaceGrantedScopes(): string[] {
  return Array.from(workspaceGrantedScopes);
}

export function hasGoogleWorkspaceScopes(requiredScopes?: string[]): boolean {
  if (!workspaceAccessToken) return false;
  if (!requiredScopes || requiredScopes.length === 0) return true;
  return requiredScopes.every((s) => workspaceGrantedScopes.has(s));
}

async function getFirebaseIdToken(): Promise<string | null> {
  try {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function fetchServerPluginStatus(): Promise<ServerPluginStatusResponse | null> {
  try {
    const idToken = await getFirebaseIdToken();
    const res = await fetch('/api/plugins/status', {
      method: 'GET',
      credentials: 'include',
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : {},
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerPluginStatusResponse;
  } catch {
    return null;
  }
}

// Persist non-secret plugin connection metadata to Firestore safely
export async function syncPluginRecordToFirestore(
  userId: string | null | undefined,
  record: PluginConnectionRecord
): Promise<void> {
  if (!userId || !auth.currentUser || auth.currentUser.uid !== userId) return;

  const path = `users/${userId}/plugin_connections/${record.pluginId}`;
  try {
    const docRef = doc(db, 'users', userId, 'plugin_connections', record.pluginId);
    const sanitized = {
      pluginId: String(record.pluginId).slice(0, 60),
      userId,
      status: record.status,
      accountLabel: record.accountLabel ? String(record.accountLabel).slice(0, 150) : '',
      keyHint: record.keyHint ? String(record.keyHint).slice(0, 32) : '',
      grantedScopes: Array.isArray(record.grantedScopes)
        ? record.grantedScopes.slice(0, 30).map((s) => String(s).slice(0, 200))
        : [],
      requestsToday: Math.max(0, Number(record.requestsToday || 0)),
      requestsTotal: Math.max(0, Number(record.requestsTotal || 0)),
      lastUsedDate: record.lastUsedDate || getTodayDateString(),
      lastVerifiedAt: record.lastVerifiedAt || Date.now(),
      lastError: record.lastError ? String(record.lastError).slice(0, 240) : '',
      updatedAt: Date.now(),
    };
    await setDoc(docRef, sanitized, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeUserPluginConnections(
  userId: string,
  onUpdate: (records: Record<string, PluginConnectionRecord>) => void
): () => void {
  if (!userId) {
    onUpdate({});
    return () => {};
  }

  onUpdate(getLocalMetadataCache(userId));

  let snapshotUnsub: (() => void) | null = null;
  let disposed = false;

  const attach = () => {
    if (disposed || snapshotUnsub) return;
    if (!auth.currentUser || auth.currentUser.uid !== userId) return;

    const path = `users/${userId}/plugin_connections`;
    try {
      const colRef = collection(db, 'users', userId, 'plugin_connections');
      const q = query(colRef, limit(50));
      snapshotUnsub = onSnapshot(
        q,
        (snap) => {
          const map: Record<string, PluginConnectionRecord> = {};
          snap.forEach((docSnap) => {
            const d = docSnap.data() as any;
            if (d && d.pluginId) {
              map[String(d.pluginId)] = {
                pluginId: String(d.pluginId),
                userId,
                status: d.status || 'disconnected',
                accountLabel: d.accountLabel || undefined,
                keyHint: d.keyHint || undefined,
                grantedScopes: Array.isArray(d.grantedScopes) ? d.grantedScopes : [],
                requestsToday: Number(d.requestsToday || 0),
                requestsTotal: Number(d.requestsTotal || 0),
                lastUsedDate: d.lastUsedDate || undefined,
                lastVerifiedAt: d.lastVerifiedAt ? Number(d.lastVerifiedAt) : undefined,
                lastError: d.lastError || undefined,
                updatedAt: Number(d.updatedAt || Date.now()),
              };
            }
          });
          saveLocalMetadataCache(userId, map);
          onUpdate(map);
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, path);
        }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  attach();
  const authUnsub = onAuthStateChanged(auth, (fbUser) => {
    if (fbUser && fbUser.uid === userId && !disposed) {
      attach();
    } else if (!fbUser && snapshotUnsub) {
      snapshotUnsub();
      snapshotUnsub = null;
    }
  });

  return () => {
    disposed = true;
    authUnsub();
    if (snapshotUnsub) {
      snapshotUnsub();
      snapshotUnsub = null;
    }
  };
}

export async function recordPluginUsageClient(
  pluginId: string,
  userId?: string | null
): Promise<void> {
  try {
    const idToken = await getFirebaseIdToken();
    await fetch('/api/plugins/execute', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({ pluginId, action: 'record_usage' }),
    });

    if (userId) {
      const cached = getLocalMetadataCache(userId);
      const today = getTodayDateString();
      const prev = cached[pluginId];
      const nextToday = prev?.lastUsedDate === today ? (prev.requestsToday || 0) + 1 : 1;
      const updated: PluginConnectionRecord = {
        pluginId,
        userId,
        status: prev?.status || 'connected',
        accountLabel: prev?.accountLabel,
        keyHint: prev?.keyHint,
        grantedScopes: prev?.grantedScopes || [],
        requestsToday: nextToday,
        requestsTotal: (prev?.requestsTotal || 0) + 1,
        lastUsedDate: today,
        lastVerifiedAt: prev?.lastVerifiedAt,
        updatedAt: Date.now(),
      };
      cached[pluginId] = updated;
      saveLocalMetadataCache(userId, cached);
      void syncPluginRecordToFirestore(userId, updated);
    }
  } catch {
    // Usage recording is non-blocking
  }
}

// Live connection verification: performs a real upstream ping for Google OAuth, 3P OAuth, API keys, and Gemini.
export async function verifyPluginConnection(
  pluginId: string,
  userId?: string | null
): Promise<{
  status: PluginVerificationStatus;
  accountLabel?: string;
  verifiedAt: number;
  error?: string;
}> {
  const plugin = getPluginById(pluginId);
  const now = Date.now();
  if (!plugin) {
    return { status: 'verification_failed', verifiedAt: now, error: 'Unknown plugin ID.' };
  }

  if (plugin.authType === 'external_only') {
    return {
      status: 'external_only',
      verifiedAt: now,
      error: plugin.apiAvailabilityNote,
    };
  }

  const persistStatus = (
    status: PluginVerificationStatus,
    accountLabel?: string,
    error?: string
  ) => {
    if (!userId) return;
    const cache = getLocalMetadataCache(userId);
    const prev = cache[pluginId];
    const updated: PluginConnectionRecord = {
      pluginId,
      userId,
      status,
      accountLabel: accountLabel || prev?.accountLabel,
      keyHint: prev?.keyHint,
      grantedScopes: prev?.grantedScopes || plugin.googleScopes || [],
      requestsToday: prev?.requestsToday || 0,
      requestsTotal: prev?.requestsTotal || 0,
      lastUsedDate: prev?.lastUsedDate || getTodayDateString(),
      lastVerifiedAt: now,
      lastError: error || '',
      updatedAt: now,
    };
    cache[pluginId] = updated;
    saveLocalMetadataCache(userId, cache);
    void syncPluginRecordToFirestore(userId, updated);
    window.dispatchEvent(new CustomEvent(PLUGINS_CHANGE_EVENT));
  };

  // Google Workspace OAuth live verification
  if (plugin.authType === 'google_oauth') {
    if (!workspaceAccessToken || !hasGoogleWorkspaceScopes(plugin.googleScopes)) {
      const st: PluginVerificationStatus =
        getLocalMetadataCache(userId)[pluginId]?.status === 'connected'
          ? 'connection_expired'
          : 'disconnected';
      const errMsg =
        st === 'connection_expired'
          ? 'Google OAuth session expired. Click Connect to refresh authorization.'
          : `${plugin.name} is not connected in this session.`;
      persistStatus(st, undefined, errMsg);
      return { status: st, verifiedAt: now, error: errMsg };
    }

    try {
      let endpoint = 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)';
      if (plugin.id === 'gmail') {
        endpoint = 'https://gmail.googleapis.com/gmail/v1/users/me/profile';
      } else if (plugin.id === 'google_calendar') {
        endpoint = 'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=1';
      } else if (plugin.id === 'google_tasks') {
        endpoint = 'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=1';
      } else if (plugin.id === 'google_chat') {
        endpoint = 'https://chat.googleapis.com/v1/spaces?pageSize=1';
      } else if (plugin.id === 'google_docs' || plugin.id === 'google_sheets') {
        // Docs & Sheets scopes verify cleanly against Drive metadata or tokeninfo if Drive readonly wasn't granted separately
        endpoint = `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(workspaceAccessToken)}`;
      }

      const res = await fetch(endpoint, {
        headers: endpoint.includes('tokeninfo')
          ? undefined
          : { Authorization: `Bearer ${workspaceAccessToken}` },
      });
      const json = await res.json().catch(() => ({}));

      if (res.status === 401 || res.status === 403) {
        if (res.status === 401) {
          workspaceAccessToken = null;
        }
        const errMsg = json?.error?.message || `Google returned HTTP ${res.status} (expired or insufficient scope).`;
        persistStatus('connection_expired', undefined, errMsg);
        return { status: 'connection_expired', verifiedAt: now, error: errMsg };
      }

      if (!res.ok) {
        const errMsg = json?.error?.message || `Verification failed (HTTP ${res.status}).`;
        persistStatus('verification_failed', undefined, errMsg);
        return { status: 'verification_failed', verifiedAt: now, error: errMsg };
      }

      const acctLabel =
        json?.emailAddress ||
        json?.user?.emailAddress ||
        json?.email ||
        workspaceAccountEmail ||
        auth.currentUser?.email ||
        'Google Connected';

      persistStatus('connected', acctLabel);
      return { status: 'connected', accountLabel: acctLabel, verifiedAt: now };
    } catch (err: any) {
      const errMsg = err?.message || 'Network failure during Google verification.';
      persistStatus('verification_failed', undefined, errMsg);
      return { status: 'verification_failed', verifiedAt: now, error: errMsg };
    }
  }

  // Server-side verification for Built-in, 3P OAuth, and Encrypted BYO Keys
  try {
    const idToken = await getFirebaseIdToken();
    const res = await fetch('/api/plugins/verify', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({ pluginId }),
    });
    const data = (await res.json().catch(() => ({}))) as any;
    const mappedStatus: PluginVerificationStatus =
      data?.status === 'connected'
        ? plugin.authType === 'builtin'
          ? 'builtin'
          : 'connected'
        : data?.status === 'connection_expired'
        ? 'connection_expired'
        : data?.status === 'disconnected'
        ? 'disconnected'
        : 'verification_failed';

    persistStatus(mappedStatus, data?.accountLabel, data?.error);
    return {
      status: mappedStatus,
      accountLabel: data?.accountLabel,
      verifiedAt: now,
      error: data?.error,
    };
  } catch (err: any) {
    const errMsg = err?.message || 'Server verification request failed.';
    persistStatus('verification_failed', undefined, errMsg);
    return { status: 'verification_failed', verifiedAt: now, error: errMsg };
  }
}

export async function connectGoogleWorkspacePlugin(
  pluginId: string,
  scopesToGrant?: string[]
): Promise<{
  email: string;
  grantedScopes: string[];
}> {
  if (isWorkspacePopupActive) {
    throw new Error('Another Google permission popup is already open.');
  }

  const plugin = getPluginById(pluginId);
  const requested = scopesToGrant || plugin?.googleScopes || [];
  const mergedScopes = Array.from(new Set([...workspaceGrantedScopes, ...requested]));

  const provider = new GoogleAuthProvider();
  mergedScopes.forEach((scope) => provider.addScope(scope));
  const customParams: Record<string, string> = {
    prompt: auth.currentUser ? 'consent select_account' : 'select_account',
  };
  if (auth.currentUser?.email) {
    customParams.login_hint = auth.currentUser.email;
  }
  provider.setCustomParameters(customParams);

  isWorkspacePopupActive = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google did not return an active Workspace access token.');
    }

    workspaceAccessToken = credential.accessToken;
    mergedScopes.forEach((s) => workspaceGrantedScopes.add(s));
    workspaceAccountEmail = result.user?.email || workspaceAccountEmail;

    if (result.user && result.user.email) {
      const authedUser = formatFirebaseUser(result.user);
      saveAuthenticatedUser(authedUser);
      window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT, { detail: authedUser }));

      const allCache = getLocalMetadataCache(result.user.uid);
      for (const p of LUNA_Z_PLUGINS) {
        if (
          p.authType === 'google_oauth' &&
          p.googleScopes &&
          p.googleScopes.every((s) => workspaceGrantedScopes.has(s))
        ) {
          const rec: PluginConnectionRecord = {
            pluginId: p.id,
            userId: result.user.uid,
            status: 'connected',
            accountLabel: result.user.email,
            grantedScopes: p.googleScopes,
            requestsToday: allCache[p.id]?.requestsToday || 0,
            requestsTotal: allCache[p.id]?.requestsTotal || 0,
            lastUsedDate: allCache[p.id]?.lastUsedDate || getTodayDateString(),
            lastVerifiedAt: Date.now(),
            updatedAt: Date.now(),
          };
          allCache[p.id] = rec;
          void syncPluginRecordToFirestore(result.user.uid, rec);
        }
      }
      saveLocalMetadataCache(result.user.uid, allCache);
    }

    // Live verify right after OAuth consent so we never fake Connected status
    await verifyPluginConnection(pluginId, result.user?.uid);

    window.dispatchEvent(new CustomEvent(PLUGINS_CHANGE_EVENT));
    return {
      email: result.user?.email || '',
      grantedScopes: Array.from(workspaceGrantedScopes),
    };
  } catch (err: any) {
    const rawMsg = String(err?.message || '');
    if (err?.code === 'auth/popup-closed-by-user') {
      throw new Error('Google permission window was closed before confirming.');
    }
    if (err?.code === 'auth/popup-blocked') {
      throw new Error('Popup blocked by browser. Allow popups for LUNA Z and retry.');
    }
    if (err?.code === 'auth/unauthorized-domain') {
      throw new Error(
        `Domain ${window.location.hostname} must be added to Firebase Authentication > Authorized domains.`
      );
    }
    if (rawMsg.includes('access_denied') || rawMsg.includes('verification process')) {
      throw new Error(
        'Google returned 403 access_denied: this email must be listed under Google Cloud Console > Google Auth platform > Audience > Test users while in Testing mode.'
      );
    }
    throw new Error(err?.message || 'Google Workspace connection failed.');
  } finally {
    isWorkspacePopupActive = false;
  }
}

export async function connectThirdPartyOAuth(
  providerId: 'canva' | 'dropbox',
  userId?: string | null
): Promise<void> {
  const prepRes = await fetch(`/api/oauth/${providerId}/url`, {
    method: 'GET',
    credentials: 'include',
  });
  const prepData = (await prepRes.json()) as any;
  if (!prepData?.configured || !prepData?.url) {
    throw new Error(
      prepData?.message ||
        `${providerId.toUpperCase()} server OAuth credentials are not configured yet.`
    );
  }

  await new Promise<void>((resolve, reject) => {
    const width = 560;
    const height = 680;
    const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
    const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);
    const popup = window.open(
      prepData.url,
      `lunaz_oauth_${providerId}`,
      `width=${width},height=${height},left=${left},top=${top}`
    );

    if (!popup) {
      reject(new Error('Popup blocked by browser. Please allow popups and try again.'));
      return;
    }

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMsg);
      window.clearInterval(pollClosed);
    };

    const onMsg = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        settled = true;
        cleanup();
        const pluginId = providerId === 'canva' ? 'canva_connect' : 'dropbox';
        await verifyPluginConnection(pluginId, userId);
        resolve();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        settled = true;
        cleanup();
        reject(new Error(event.data?.error || 'OAuth authorization failed.'));
      }
    };

    window.addEventListener('message', onMsg);
    const pollClosed = window.setInterval(() => {
      if (popup.closed && !settled) {
        settled = true;
        cleanup();
        reject(new Error('Authorization window closed before completing sign-in.'));
      }
    }, 500);
  });
}

export async function disconnectThirdPartyOAuth(
  providerId: 'canva' | 'dropbox',
  userId?: string | null
): Promise<void> {
  await fetch(`/api/oauth/${providerId}/disconnect`, {
    method: 'POST',
    credentials: 'include',
  });
  const pluginId = providerId === 'canva' ? 'canva_connect' : 'dropbox';
  if (userId && auth.currentUser?.uid === userId) {
    const path = `users/${userId}/plugin_connections/${pluginId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'plugin_connections', pluginId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    const cache = getLocalMetadataCache(userId);
    delete cache[pluginId];
    saveLocalMetadataCache(userId, cache);
  }
  window.dispatchEvent(new CustomEvent(PLUGINS_CHANGE_EVENT));
}

export async function saveEncryptedPluginApiKey(
  pluginId: string,
  apiKey: string,
  userId?: string | null
): Promise<{ keyHint: string; accountLabel: string }> {
  const idToken = await getFirebaseIdToken();
  if (!idToken) {
    throw new Error('Please sign in with Google first to store encrypted API keys.');
  }

  const res = await fetch('/api/plugins/keys', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ pluginId, apiKey }),
  });
  const data = (await res.json()) as any;
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to verify and store encrypted API key.');
  }

  if (userId) {
    const rec: PluginConnectionRecord = {
      pluginId,
      userId,
      status: 'connected',
      accountLabel: data.accountLabel || data.keyHint,
      keyHint: data.keyHint,
      grantedScopes: [],
      requestsToday: 0,
      requestsTotal: 0,
      lastVerifiedAt: Date.now(),
      updatedAt: Date.now(),
    };
    const cache = getLocalMetadataCache(userId);
    cache[pluginId] = rec;
    saveLocalMetadataCache(userId, cache);
    void syncPluginRecordToFirestore(userId, rec);
  }
  window.dispatchEvent(new CustomEvent(PLUGINS_CHANGE_EVENT));
  return { keyHint: data.keyHint, accountLabel: data.accountLabel };
}

export async function deleteEncryptedPluginApiKey(
  pluginId: string,
  userId?: string | null
): Promise<void> {
  const idToken = await getFirebaseIdToken();
  if (!idToken) {
    throw new Error('Sign in required to manage API keys.');
  }

  const res = await fetch(`/api/plugins/keys/${encodeURIComponent(pluginId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any)?.error || 'Failed to remove key.');
  }

  if (userId && auth.currentUser?.uid === userId) {
    const path = `users/${userId}/plugin_connections/${pluginId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'plugin_connections', pluginId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    const cache = getLocalMetadataCache(userId);
    delete cache[pluginId];
    saveLocalMetadataCache(userId, cache);
  }
  window.dispatchEvent(new CustomEvent(PLUGINS_CHANGE_EVENT));
}

export async function disconnectWorkspacePlugin(
  pluginId: string,
  userId?: string | null
): Promise<void> {
  const plugin = getPluginById(pluginId);
  if (plugin?.googleScopes) {
    plugin.googleScopes.forEach((s) => workspaceGrantedScopes.delete(s));
  }
  if (userId && auth.currentUser?.uid === userId) {
    const path = `users/${userId}/plugin_connections/${pluginId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'plugin_connections', pluginId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    const cache = getLocalMetadataCache(userId);
    delete cache[pluginId];
    saveLocalMetadataCache(userId, cache);
  }
  window.dispatchEvent(new CustomEvent(PLUGINS_CHANGE_EVENT));
}

export async function launchGooglePickerWithAuth(): Promise<PickedDriveFile[]> {
  const required = [
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/drive.metadata.readonly',
  ];
  if (!hasGoogleWorkspaceScopes(required)) {
    await connectGoogleWorkspacePlugin('google_picker', required);
  }
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Google Drive authorization required to open Google Picker.');
  }
  const picked = await openGoogleDrivePicker(token);
  if (picked.length > 0) {
    void recordPluginUsageClient('google_picker', auth.currentUser?.uid);
  }
  return picked;
}

// ======================================================
// GOOGLE WORKSPACE & 3P API EXECUTORS
// ======================================================

async function googleFetch(url: string, options: RequestInit = {}): Promise<any> {
  if (!workspaceAccessToken) {
    throw new Error('WORKSPACE_NEEDS_AUTH');
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${workspaceAccessToken}`,
    },
  });
  if (res.status === 401) {
    workspaceAccessToken = null;
    window.dispatchEvent(new CustomEvent(PLUGINS_CHANGE_EVENT));
    throw new Error('WORKSPACE_NEEDS_AUTH');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = json?.error?.message || `Google API request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return json;
}

export async function searchGoogleDriveFiles(searchText: string): Promise<
  Array<{ id: string; name: string; mimeType: string; webViewLink?: string; modifiedTime?: string }>
> {
  const clean = searchText.replace(/['\\]/g, '').trim();
  const qParam = clean
    ? `trashed = false and name contains '${clean}'`
    : 'trashed = false';
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    qParam
  )}&pageSize=8&fields=${encodeURIComponent(
    'files(id,name,mimeType,webViewLink,modifiedTime)'
  )}&orderBy=modifiedTime desc`;
  const data = await googleFetch(url);
  void recordPluginUsageClient('google_drive', auth.currentUser?.uid);
  return Array.isArray(data?.files) ? data.files : [];
}

export async function createGoogleDriveFile(
  fileName: string,
  content: string,
  mimeType = 'text/plain'
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const boundary = 'luna_z_boundary_' + Math.random().toString(36).slice(2);
  const metadata = { name: fileName, mimeType };
  const multipartBody =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  const data = await googleFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  void recordPluginUsageClient('google_drive', auth.currentUser?.uid);
  return data;
}

export async function searchGmailMessages(queryText: string): Promise<
  Array<{ id: string; subject: string; from: string; date: string; snippet: string }>
> {
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=6${
    queryText ? `&q=${encodeURIComponent(queryText)}` : ''
  }`;
  const listData = await googleFetch(listUrl);
  const items = Array.isArray(listData?.messages) ? listData.messages.slice(0, 6) : [];
  const results = await Promise.all(
    items.map(async (item: { id: string }) => {
      const msg = await googleFetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`
      );
      const headers: Array<{ name: string; value: string }> = msg?.payload?.headers || [];
      const getH = (n: string) =>
        headers.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value || '';
      return {
        id: item.id,
        subject: getH('Subject') || '(No Subject)',
        from: getH('From') || 'Unknown sender',
        date: getH('Date') || '',
        snippet: String(msg?.snippet || ''),
      };
    })
  );
  void recordPluginUsageClient('gmail', auth.currentUser?.uid);
  return results;
}

export async function sendGmailMessage(
  to: string,
  subject: string,
  bodyText: string
): Promise<{ id: string }> {
  const rawMime = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    bodyText,
  ].join('\r\n');

  const encoded = btoa(unescape(encodeURIComponent(rawMime)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const data = await googleFetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: encoded }),
  });
  void recordPluginUsageClient('gmail', auth.currentUser?.uid);
  return data;
}

export async function listGoogleCalendarEvents(): Promise<
  Array<{ id: string; summary: string; start: string; end: string; htmlLink?: string }>
> {
  const nowIso = new Date().toISOString();
  const nextWeekIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
    nowIso
  )}&timeMax=${encodeURIComponent(nextWeekIso)}&singleEvents=true&orderBy=startTime&maxResults=10`;
  const data = await googleFetch(url);
  void recordPluginUsageClient('google_calendar', auth.currentUser?.uid);
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map((ev: any) => ({
    id: ev.id,
    summary: ev.summary || '(Untitled event)',
    start: ev.start?.dateTime || ev.start?.date || '',
    end: ev.end?.dateTime || ev.end?.date || '',
    htmlLink: ev.htmlLink,
  }));
}

export async function createGoogleCalendarEvent(params: {
  summary: string;
  startIso: string;
  endIso: string;
  description?: string;
}): Promise<{ id: string; htmlLink?: string; summary: string }> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const data = await googleFetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summary: params.summary,
        description: params.description || 'Created via LUNA Z',
        start: { dateTime: params.startIso, timeZone },
        end: { dateTime: params.endIso, timeZone },
      }),
    }
  );
  void recordPluginUsageClient('google_calendar', auth.currentUser?.uid);
  return data;
}

export async function createGoogleDocDocument(
  title: string,
  bodyContent: string
): Promise<{ documentId: string; title: string; url: string }> {
  const created = await googleFetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  const docId = created.documentId;
  if (docId && bodyContent.trim()) {
    await googleFetch(`https://docs.googleapis.com/v1/documents/${docId}:batchUpdate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: bodyContent,
            },
          },
        ],
      }),
    });
  }
  void recordPluginUsageClient('google_docs', auth.currentUser?.uid);
  return {
    documentId: docId,
    title: created.title || title,
    url: `https://docs.google.com/document/d/${docId}/edit`,
  };
}

export async function listGoogleTasks(): Promise<
  Array<{ id: string; title: string; status: string; due?: string }>
> {
  const data = await googleFetch(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists/@default/tasks?showCompleted=false&maxResults=15'
  );
  void recordPluginUsageClient('google_tasks', auth.currentUser?.uid);
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map((t: any) => ({
    id: t.id,
    title: t.title || '(Untitled task)',
    status: t.status || 'needsAction',
    due: t.due,
  }));
}

export async function createGoogleTask(
  title: string,
  notes?: string
): Promise<{ id: string; title: string }> {
  const data = await googleFetch(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists/@default/tasks',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, notes: notes || '' }),
    }
  );
  void recordPluginUsageClient('google_tasks', auth.currentUser?.uid);
  return data;
}

export async function listGoogleChatSpaces(): Promise<
  Array<{ name: string; displayName: string; type?: string }>
> {
  const data = await googleFetch('https://chat.googleapis.com/v1/spaces?pageSize=10');
  void recordPluginUsageClient('google_chat', auth.currentUser?.uid);
  const spaces = Array.isArray(data?.spaces) ? data.spaces : [];
  return spaces.map((s: any) => ({
    name: s.name,
    displayName: s.displayName || s.name,
    type: s.spaceType,
  }));
}

export async function postGoogleChatMessage(
  spaceName: string,
  text: string
): Promise<{ name: string }> {
  const normalizedSpace = spaceName.startsWith('spaces/') ? spaceName : `spaces/${spaceName}`;
  const data = await googleFetch(`https://chat.googleapis.com/v1/${normalizedSpace}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  void recordPluginUsageClient('google_chat', auth.currentUser?.uid);
  return data;
}

export async function readGoogleSheetSample(spreadsheetId: string): Promise<{
  title: string;
  sheets: string[];
  values: string[][];
}> {
  const meta = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=properties.title,sheets.properties.title`
  );
  const sheetNames = Array.isArray(meta?.sheets)
    ? meta.sheets.map((s: any) => s?.properties?.title).filter(Boolean)
    : ['Sheet1'];
  const firstSheet = sheetNames[0] || 'Sheet1';
  const valuesRes = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`${firstSheet}!A1:H20`)}`
  );
  void recordPluginUsageClient('google_sheets', auth.currentUser?.uid);
  return {
    title: meta?.properties?.title || 'Google Sheet',
    sheets: sheetNames,
    values: Array.isArray(valuesRes?.values) ? valuesRes.values : [],
  };
}

export async function executeNotionSearch(queryText: string): Promise<
  Array<{ id: string; title: string; url?: string; objectType: string }>
> {
  const idToken = await getFirebaseIdToken();
  const res = await fetch('/api/plugins/execute', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({
      pluginId: 'notion_api',
      action: 'search',
      params: { query: queryText },
    }),
  });
  const data = (await res.json()) as any;
  if (!res.ok) throw new Error(data?.error || 'Notion search failed.');
  return Array.isArray(data?.items) ? data.items : [];
}

export async function executeYouTubeSearch(queryText: string): Promise<
  Array<{ videoId?: string; title: string; channelTitle?: string; url?: string }>
> {
  const idToken = await getFirebaseIdToken();
  const res = await fetch('/api/plugins/execute', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({
      pluginId: 'youtube_data_api',
      action: 'search_videos',
      params: { query: queryText },
    }),
  });
  const data = (await res.json()) as any;
  if (!res.ok) throw new Error(data?.error || 'YouTube search failed.');
  return Array.isArray(data?.items) ? data.items : [];
}
