import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const globalVault = globalThis as typeof globalThis & {
  __lunaZVaultKey?: Buffer;
  __lunaZApiKeys?: Map<string, Map<string, EncryptedSecretRecord>>;
  __lunaZPluginUsage?: Map<string, Map<string, PluginUsageRecord>>;
  __googleCertCache?: { certs: Record<string, string>; expiresAt: number };
};

export interface EncryptedSecretRecord {
  pluginId: string;
  iv: string;
  authTag: string;
  ciphertext: string;
  keyHint: string;
  updatedAt: number;
}

export interface PluginUsageRecord {
  pluginId: string;
  requestsToday: number;
  requestsTotal: number;
  lastDate: string; // YYYY-MM-DD
  lastUsedAt: number;
}

const apiKeyStore = (globalVault.__lunaZApiKeys ??= new Map());
const usageStore = (globalVault.__lunaZPluginUsage ??= new Map());

const BYO_KEY_PLUGIN_IDS = new Set([
  "openai_api",
  "anthropic_api",
  "perplexity_api",
  "deepseek_api",
  "grok_api",
  "groq_api",
  "openrouter_api",
  "descript",
  "vidiq",
  "uplika",
  "stability_api",
  "notion_api",
  "youtube_data_api",
]);

export function isByoKeyPlugin(pluginId: string): boolean {
  return BYO_KEY_PLUGIN_IDS.has(pluginId);
}

function getVaultMasterKey(): Buffer {
  if (globalVault.__lunaZVaultKey) {
    return globalVault.__lunaZVaultKey;
  }
  const configured = process.env["PLUGIN_VAULT_SECRET"];
  if (configured && configured.trim().length >= 16) {
    globalVault.__lunaZVaultKey = crypto
      .createHash("sha256")
      .update(configured.trim(), "utf8")
      .digest();
    return globalVault.__lunaZVaultKey;
  }
  // Ephemeral strong random 256-bit AES key if env var not set
  globalVault.__lunaZVaultKey = crypto.randomBytes(32);
  return globalVault.__lunaZVaultKey;
}

export function maskSecretHint(secret: string): string {
  const clean = secret.trim();
  if (clean.length <= 8) {
    return `${clean.slice(0, 2)}••••`;
  }
  return `${clean.slice(0, 5)}••••${clean.slice(-4)}`;
}

export function encryptSecret(plaintext: string): {
  iv: string;
  authTag: string;
  ciphertext: string;
} {
  const key = getVaultMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return {
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: encrypted.toString("base64"),
  };
}

export function decryptSecret(record: EncryptedSecretRecord): string | null {
  try {
    const key = getVaultMasterKey();
    const iv = Buffer.from(record.iv, "base64");
    const authTag = Buffer.from(record.authTag, "base64");
    const ciphertext = Buffer.from(record.ciphertext, "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function saveUserEncryptedKey(
  uid: string,
  pluginId: string,
  plaintextKey: string
): { pluginId: string; keyHint: string; updatedAt: number } {
  const clean = plaintextKey.trim();
  const { iv, authTag, ciphertext } = encryptSecret(clean);
  const updatedAt = Date.now();
  const keyHint = maskSecretHint(clean);

  let userMap = apiKeyStore.get(uid);
  if (!userMap) {
    userMap = new Map();
    apiKeyStore.set(uid, userMap);
  }
  userMap.set(pluginId, {
    pluginId,
    iv,
    authTag,
    ciphertext,
    keyHint,
    updatedAt,
  });

  return { pluginId, keyHint, updatedAt };
}

export function getUserDecryptedKey(uid: string | undefined, pluginId: string): string | null {
  if (!uid) return null;
  const userMap = apiKeyStore.get(uid);
  const record = userMap?.get(pluginId);
  if (!record) return null;
  return decryptSecret(record);
}

export function deleteUserEncryptedKey(uid: string, pluginId: string): boolean {
  const userMap = apiKeyStore.get(uid);
  if (!userMap) return false;
  return userMap.delete(pluginId);
}

export function getUserKeyMetadataMap(
  uid: string | undefined
): Record<string, { configured: boolean; keyHint: string; updatedAt: number }> {
  const out: Record<string, { configured: boolean; keyHint: string; updatedAt: number }> = {};
  if (!uid) return out;
  const userMap = apiKeyStore.get(uid);
  if (!userMap) return out;
  for (const [pluginId, rec] of userMap.entries()) {
    out[pluginId] = {
      configured: true,
      keyHint: rec.keyHint,
      updatedAt: rec.updatedAt,
    };
  }
  return out;
}

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function recordPluginUsage(uid: string, pluginId: string): PluginUsageRecord {
  const today = getTodayDateString();
  let userUsage = usageStore.get(uid);
  if (!userUsage) {
    userUsage = new Map();
    usageStore.set(uid, userUsage);
  }
  const existing = userUsage.get(pluginId);
  const nextToday =
    existing && existing.lastDate === today ? existing.requestsToday + 1 : 1;
  const nextTotal = (existing?.requestsTotal || 0) + 1;

  const updated: PluginUsageRecord = {
    pluginId,
    requestsToday: nextToday,
    requestsTotal: nextTotal,
    lastDate: today,
    lastUsedAt: Date.now(),
  };
  userUsage.set(pluginId, updated);
  return updated;
}

export function getUserUsageMap(uid: string | undefined): Record<string, PluginUsageRecord> {
  const out: Record<string, PluginUsageRecord> = {};
  if (!uid) return out;
  const today = getTodayDateString();
  const userUsage = usageStore.get(uid);
  if (!userUsage) return out;
  for (const [pluginId, rec] of userUsage.entries()) {
    out[pluginId] = {
      ...rec,
      requestsToday: rec.lastDate === today ? rec.requestsToday : 0,
    };
  }
  return out;
}

let cachedFirebaseProjectId: string | null = null;
function getFirebaseProjectId(): string {
  if (cachedFirebaseProjectId) return cachedFirebaseProjectId;
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    const parsed = JSON.parse(fs.readFileSync(configPath, "utf8"));
    if (parsed?.projectId) {
      cachedFirebaseProjectId = String(parsed.projectId);
      return cachedFirebaseProjectId;
    }
  } catch {
    // ignore
  }
  return "";
}

function decodeBase64UrlJson(segment: string): any {
  const padLen = (4 - (segment.length % 4)) % 4;
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
  return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (
    globalVault.__googleCertCache &&
    globalVault.__googleCertCache.expiresAt > now
  ) {
    return globalVault.__googleCertCache.certs;
  }

  const resp = await fetch(
    "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
  );
  if (!resp.ok) {
    throw new Error("Could not fetch Firebase verification certificates.");
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get("cache-control") || "";
  const match = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Math.min(Number(match[1]) || 3600, 21600) : 3600;
  globalVault.__googleCertCache = {
    certs,
    expiresAt: now + maxAgeSec * 1000,
  };
  return certs;
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Google's official public X509 certificates.
 */
export async function verifyFirebaseBearerToken(
  authHeader: string | undefined
): Promise<{ uid: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const header = decodeBase64UrlJson(parts[0]);
    const payload = decodeBase64UrlJson(parts[1]);
    if (header?.alg !== "RS256" || typeof header?.kid !== "string") {
      return null;
    }

    const projectId = getFirebaseProjectId();
    if (!projectId) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.exp !== "number" ||
      payload.exp <= nowSec
    ) {
      return null;
    }

    const certs = await fetchGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const signingInput = `${parts[0]}.${parts[1]}`;
    const signatureBytes = Buffer.from(
      parts[2].replace(/-/g, "+").replace(/_/g, "/") +
        "=".repeat((4 - (parts[2].length % 4)) % 4),
      "base64"
    );

    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(signingInput);
    verifier.end();
    const isValid = verifier.verify(certPem, signatureBytes);
    if (!isValid) return null;

    return {
      uid: payload.sub,
      email: typeof payload.email === "string" ? payload.email : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Validates an API key against the provider's official verification endpoint (strict host allowlist).
 */
export async function verifyExternalApiKey(
  pluginId: string,
  apiKey: string
): Promise<{ valid: boolean; expired?: boolean; accountLabel?: string; warning?: string }> {
  const cleanKey = apiKey.trim();
  if (cleanKey.length < 10 || cleanKey.length > 512) {
    return { valid: false, warning: "API key format appears invalid." };
  }

  try {
    if (pluginId === "openai_api") {
      const r = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `OpenAI rejected this key (HTTP ${r.status}). Verify billing & key permissions.`,
        };
      }
      return { valid: true, accountLabel: "OpenAI API Verified" };
    }

    if (pluginId === "perplexity_api") {
      const r = await fetch("https://api.perplexity.ai/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cleanKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "sonar",
          messages: [{ role: "user", content: "ping" }],
          max_tokens: 1,
        }),
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `Perplexity rejected this API key (HTTP ${r.status}).`,
        };
      }
      return { valid: true, accountLabel: "Perplexity Sonar Verified" };
    }

    if (pluginId === "deepseek_api") {
      const r = await fetch("https://api.deepseek.com/models", {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `DeepSeek rejected this API key (HTTP ${r.status}).`,
        };
      }
      return { valid: true, accountLabel: "DeepSeek API Verified" };
    }

    if (pluginId === "grok_api") {
      const r = await fetch("https://api.x.ai/v1/models", {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `xAI Grok rejected this API key (HTTP ${r.status}).`,
        };
      }
      return { valid: true, accountLabel: "xAI Grok API Verified" };
    }

    if (pluginId === "groq_api") {
      const r = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `Groq rejected this key (HTTP ${r.status}).`,
        };
      }
      return { valid: true, accountLabel: "Groq Cloud Verified" };
    }

    if (pluginId === "openrouter_api") {
      const r = await fetch("https://openrouter.ai/api/v1/auth/key", {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `OpenRouter rejected this key (HTTP ${r.status}).`,
        };
      }
      const data = (await r.json().catch(() => null)) as any;
      const label = data?.data?.label || "OpenRouter Verified";
      return { valid: true, accountLabel: String(label) };
    }

    if (pluginId === "anthropic_api") {
      const r = await fetch("https://api.anthropic.com/v1/models", {
        headers: {
          "x-api-key": cleanKey,
          "anthropic-version": "2023-06-01",
        },
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `Anthropic rejected this key (HTTP ${r.status}).`,
        };
      }
      return { valid: true, accountLabel: "Anthropic Console Verified" };
    }

    if (pluginId === "stability_api") {
      const r = await fetch("https://api.stability.ai/v1/user/account", {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `Stability AI rejected this key (HTTP ${r.status}).`,
        };
      }
      const data = (await r.json().catch(() => null)) as any;
      return {
        valid: true,
        accountLabel: data?.email || "Stability Account Verified",
      };
    }

    if (pluginId === "notion_api") {
      const r = await fetch("https://api.notion.com/v1/users/me", {
        headers: {
          Authorization: `Bearer ${cleanKey}`,
          "Notion-Version": "2022-06-28",
        },
      });
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401,
          warning: `Notion rejected this integration token (HTTP ${r.status}).`,
        };
      }
      const data = (await r.json().catch(() => null)) as any;
      return {
        valid: true,
        accountLabel: data?.name ? `Notion (${String(data.name)})` : "Notion Workspace Verified",
      };
    }

    if (pluginId === "youtube_data_api") {
      const r = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=id&chart=mostPopular&maxResults=1&key=${encodeURIComponent(
          cleanKey
        )}`
      );
      if (!r.ok) {
        return {
          valid: false,
          expired: r.status === 401 || r.status === 403,
          warning: `YouTube Data API v3 rejected this key (HTTP ${r.status}). Enable YouTube Data API v3 in Google Cloud.`,
        };
      }
      return { valid: true, accountLabel: "YouTube Data API v3 Verified" };
    }

    if (pluginId === "uplika") {
      const r = await fetch("https://api.uplika.com/v1/channels", {
        headers: { Authorization: `Bearer ${cleanKey}` },
      }).catch(() => null);
      if (r && r.status === 401) {
        return {
          valid: false,
          expired: true,
          warning: "Uplika rejected this token (401 Unauthorized).",
        };
      }
      return {
        valid: true,
        accountLabel: "Uplika Key Stored (AES-256-GCM)",
      };
    }

    return {
      valid: true,
      accountLabel: `${pluginId.toUpperCase()} Key Stored (AES-256-GCM)`,
    };
  } catch (err: any) {
    return {
      valid: false,
      warning: err?.message || "Could not verify API key with provider.",
    };
  }
}
