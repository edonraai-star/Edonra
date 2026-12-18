import crypto from "node:crypto";

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

export type OAuth3PProviderId = "canva" | "dropbox";

export interface OAuth3PProviderTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  scope?: string;
  accountLabel?: string;
  updatedAt: number;
}

interface PendingStateEntry {
  provider: OAuth3PProviderId;
  nonceHash: string;
  codeVerifier: string;
  uid?: string;
  expiresAt: number;
}

interface ServerOAuthSession {
  providers: Partial<Record<OAuth3PProviderId, OAuth3PProviderTokens>>;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __lunaZOAuthPendingStates?: Map<string, PendingStateEntry>;
  __lunaZOAuthSessions?: Map<string, ServerOAuthSession>;
  __lunaZVaultEncryptionKey?: Buffer;
};

const pendingStates = (globalStore.__lunaZOAuthPendingStates ??= new Map());
const sessions = (globalStore.__lunaZOAuthSessions ??= new Map());

export const STATE_COOKIE_NAME = "oauth_state_nonce";
export const SESSION_COOKIE_NAME = "oauth_session";

export function getAppUrl(): string {
  const raw = process.env["APP_URL"] || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  try {
    return originHeader === getExpectedOrigin();
  } catch {
    return false;
  }
}

export function getRedirectUri(callbackPath = "/auth/callback"): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

function toBase64Url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function createPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = toBase64Url(crypto.randomBytes(48));
  const codeChallenge = toBase64Url(
    crypto.createHash("sha256").update(codeVerifier, "utf8").digest()
  );
  return { codeVerifier, codeChallenge };
}

export function createOAuthState(
  provider: OAuth3PProviderId,
  codeVerifier: string,
  uid?: string
): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString("hex");
  const nonce = crypto.randomBytes(32).toString("hex");
  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    uid,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): PendingStateEntry | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, "utf8");
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), "utf8");
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return null;
  }
  return entry;
}

export function saveProviderSessionToken(
  sessionId: string,
  provider: OAuth3PProviderId,
  tokens: OAuth3PProviderTokens
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }

  const existing = sessions.get(sessionId);
  const providers = existing?.providers ? { ...existing.providers } : {};
  providers[provider] = tokens;
  sessions.set(sessionId, {
    providers,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getProviderSessionTokens(
  sessionId: string | undefined,
  provider: OAuth3PProviderId
): OAuth3PProviderTokens | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry.providers[provider] || null;
}

export function getAllSessionProviderStatus(sessionId: string | undefined): Record<
  OAuth3PProviderId,
  { connected: boolean; accountLabel?: string; updatedAt?: number; scope?: string }
> {
  const canva = getProviderSessionTokens(sessionId, "canva");
  const dropbox = getProviderSessionTokens(sessionId, "dropbox");
  return {
    canva: {
      connected: Boolean(canva?.accessToken),
      accountLabel: canva?.accountLabel,
      updatedAt: canva?.updatedAt,
      scope: canva?.scope,
    },
    dropbox: {
      connected: Boolean(dropbox?.accessToken),
      accountLabel: dropbox?.accountLabel,
      updatedAt: dropbox?.updatedAt,
      scope: dropbox?.scope,
    },
  };
}

export function removeProviderFromSession(
  sessionId: string | undefined,
  provider: OAuth3PProviderId
): OAuth3PProviderTokens | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  const existing = entry.providers[provider] || null;
  delete entry.providers[provider];
  return existing;
}

export function renderOAuthCallbackHtml(
  success: boolean,
  provider?: OAuth3PProviderId,
  errorMessage?: string
): string {
  const payload = success
    ? { type: "OAUTH_AUTH_SUCCESS", provider }
    : {
        type: "OAUTH_AUTH_ERROR",
        provider,
        error: errorMessage || "Authentication failed",
      };
  const safeJson = JSON.stringify(payload).replace(/</g, "\\u003c");
  const statusText = success
    ? "Authentication successful. This window will close automatically."
    : "Authentication failed. You can close this window and try again.";

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>LUNA-Z OAuth Callback</title></head>
  <body style="font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center;color:#0f172a;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
