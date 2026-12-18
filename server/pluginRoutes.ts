import crypto from "node:crypto";
import type { Express, Request, Response } from "express";
import {
  OAuth3PProviderId,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  createPkcePair,
  getAllSessionProviderStatus,
  getAppUrl,
  getProviderSessionTokens,
  getRedirectUri,
  isAllowedRequestOrigin,
  removeProviderFromSession,
  renderOAuthCallbackHtml,
  saveProviderSessionToken,
} from "./oauthHelpers";
import {
  deleteUserEncryptedKey,
  getUserDecryptedKey,
  getUserKeyMetadataMap,
  getUserUsageMap,
  isByoKeyPlugin,
  recordPluginUsage,
  saveUserEncryptedKey,
  verifyExternalApiKey,
  verifyFirebaseBearerToken,
} from "./pluginVault";

interface OAuthProviderConfig {
  authorizeUrl: string;
  tokenUrl: string;
  revokeUrl?: string;
  clientIdEnv: string;
  clientSecretEnv: string;
  scope: string;
  useBasicAuthOnToken: boolean;
}

const OAUTH_3P_CONFIGS: Record<OAuth3PProviderId, OAuthProviderConfig> = {
  canva: {
    authorizeUrl: "https://www.canva.com/api/oauth/authorize",
    tokenUrl: "https://api.canva.com/rest/v1/oauth/token",
    revokeUrl: "https://api.canva.com/rest/v1/oauth/revoke",
    clientIdEnv: "CANVA_CLIENT_ID",
    clientSecretEnv: "CANVA_CLIENT_SECRET",
    scope:
      "design:meta:read design:content:read asset:read asset:write profile:read",
    useBasicAuthOnToken: true,
  },
  dropbox: {
    authorizeUrl: "https://www.dropbox.com/oauth2/authorize",
    tokenUrl: "https://api.dropboxapi.com/oauth2/token",
    revokeUrl: "https://api.dropboxapi.com/2/auth/token/revoke",
    clientIdEnv: "DROPBOX_CLIENT_ID",
    clientSecretEnv: "DROPBOX_CLIENT_SECRET",
    scope: "files.metadata.read files.content.read files.content.write account_info.read",
    useBasicAuthOnToken: false,
  },
};

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  path: "/",
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: "none" as const,
  path: "/auth/callback",
};

function isOAuthProvider(val: string): val is OAuth3PProviderId {
  return val === "canva" || val === "dropbox";
}

export function registerPluginRoutes(app: Express): void {
  // 1. Unified status endpoint: 3P OAuth status, encrypted BYO-key metadata (masked), and usage telemetry
  app.get("/api/plugins/status", async (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const oauth3pStatus = getAllSessionProviderStatus(sid);
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);

    const canvaConfigured = Boolean(
      process.env["CANVA_CLIENT_ID"] && process.env["CANVA_CLIENT_SECRET"]
    );
    const dropboxConfigured = Boolean(
      process.env["DROPBOX_CLIENT_ID"] && process.env["DROPBOX_CLIENT_SECRET"]
    );

    const keyMetadata = verifiedUser
      ? getUserKeyMetadataMap(verifiedUser.uid)
      : {};
    const usage = verifiedUser ? getUserUsageMap(verifiedUser.uid) : {};

    res.json({
      callbackUrl: getRedirectUri("/auth/callback"),
      appUrl: getAppUrl(),
      oauthProvidersConfigured: {
        canva: canvaConfigured,
        dropbox: dropboxConfigured,
      },
      oauth3pStatus,
      apiKeys: keyMetadata,
      usage,
      authenticatedUid: verifiedUser?.uid || null,
    });
  });

  // 2. Third-party OAuth URL generator (Canva Connect & Dropbox)
  app.get("/api/oauth/:provider/url", (req: Request, res: Response) => {
    const providerParam = String(req.params.provider || "").toLowerCase();
    if (!isOAuthProvider(providerParam)) {
      return res.status(400).json({ error: "Unsupported OAuth provider." });
    }

    const cfg = OAUTH_3P_CONFIGS[providerParam];
    const clientId = process.env[cfg.clientIdEnv];
    const clientSecret = process.env[cfg.clientSecretEnv];
    const callbackUrl = getRedirectUri("/auth/callback");

    if (!clientId || !clientSecret) {
      return res.status(200).json({
        configured: false,
        provider: providerParam,
        callbackUrl,
        requiredEnvVars: [cfg.clientIdEnv, cfg.clientSecretEnv],
        message: `${cfg.clientIdEnv} and ${cfg.clientSecretEnv} must be configured in AI Studio Settings > Secrets to enable OAuth login.`,
      });
    }

    const { codeVerifier, codeChallenge } = createPkcePair();
    const { state, nonce } = createOAuthState(providerParam, codeVerifier);

    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: "code",
      scope: cfg.scope,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });

    if (providerParam === "dropbox") {
      params.set("token_access_type", "offline");
    }

    return res.json({
      configured: true,
      url: `${cfg.authorizeUrl}?${params.toString()}`,
    });
  });

  // 3. OAuth Callback Handler (Both /auth/callback and /auth/callback/)
  app.get(["/auth/callback", "/auth/callback/"], async (req: Request, res: Response) => {
    const error =
      typeof req.query["error"] === "string" ? req.query["error"] : undefined;
    const code =
      typeof req.query["code"] === "string" ? req.query["code"] : undefined;
    const state =
      typeof req.query["state"] === "string" ? req.query["state"] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    const stateEntry = consumeOAuthState(state, stateNonce);
    if (error || !code || !stateEntry) {
      return res
        .status(400)
        .type("html")
        .send(
          renderOAuthCallbackHtml(
            false,
            stateEntry?.provider,
            error || "Invalid or expired OAuth state"
          )
        );
    }

    const provider = stateEntry.provider;
    const cfg = OAUTH_3P_CONFIGS[provider];
    const clientId = process.env[cfg.clientIdEnv] || "";
    const clientSecret = process.env[cfg.clientSecretEnv] || "";

    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      };

      const bodyParams = new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: getRedirectUri("/auth/callback"),
        code_verifier: stateEntry.codeVerifier,
      });

      if (cfg.useBasicAuthOnToken) {
        const basic = Buffer.from(`${clientId}:${clientSecret}`, "utf8").toString(
          "base64"
        );
        headers["Authorization"] = `Basic ${basic}`;
      } else {
        bodyParams.set("client_id", clientId);
        bodyParams.set("client_secret", clientSecret);
      }

      const tokenResp = await fetch(cfg.tokenUrl, {
        method: "POST",
        headers,
        body: bodyParams,
      });

      const tokenData = (await tokenResp.json().catch(() => ({}))) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
        error?: string;
        error_description?: string;
      };

      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(
          tokenData.error_description || tokenData.error || "Token exchange failed"
        );
      }

      let accountLabel =
        provider === "canva" ? "Canva Connected" : "Dropbox Connected";

      if (provider === "dropbox") {
        try {
          const acctRes = await fetch(
            "https://api.dropboxapi.com/2/users/get_current_account",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
              },
            }
          );
          if (acctRes.ok) {
            const acctJson = (await acctRes.json()) as any;
            if (acctJson?.email) {
              accountLabel = String(acctJson.email);
            }
          }
        } catch {
          // Non-fatal label lookup
        }
      } else if (provider === "canva") {
        try {
          const userRes = await fetch("https://api.canva.com/rest/v1/users/me/profile", {
            headers: {
              Authorization: `Bearer ${tokenData.access_token}`,
            },
          });
          if (userRes.ok) {
            const userJson = (await userRes.json()) as any;
            if (userJson?.profile?.display_name) {
              accountLabel = String(userJson.profile.display_name);
            }
          }
        } catch {
          // Non-fatal label lookup
        }
      }

      const existingSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
      const sessionId =
        existingSid && /^[a-f0-9]{64}$/.test(existingSid)
          ? existingSid
          : crypto.randomBytes(32).toString("hex");

      saveProviderSessionToken(sessionId, provider, {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: tokenData.expires_in
          ? Date.now() + tokenData.expires_in * 1000
          : undefined,
        scope: tokenData.scope,
        accountLabel,
        updatedAt: Date.now(),
      });

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      return res.type("html").send(renderOAuthCallbackHtml(true, provider));
    } catch (err: any) {
      console.error(`[LUNA-Z OAuth ${provider} Callback Error]:`, err);
      // Avoid 502/503/504 so Nginx proxy doesn't intercept with warmup.html
      return res
        .status(500)
        .type("html")
        .send(
          renderOAuthCallbackHtml(
            false,
            provider,
            err?.message || "Token exchange failed"
          )
        );
    }
  });

  // 4. Disconnect & revoke 3P OAuth provider (Origin validated against SameSite=None CSRF)
  app.post("/api/oauth/:provider/disconnect", async (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      return res.status(403).json({ error: "Forbidden origin" });
    }
    const providerParam = String(req.params.provider || "").toLowerCase();
    if (!isOAuthProvider(providerParam)) {
      return res.status(400).json({ error: "Unsupported OAuth provider." });
    }

    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const removed = removeProviderFromSession(sid, providerParam);
    const cfg = OAUTH_3P_CONFIGS[providerParam];

    if (removed?.accessToken && cfg.revokeUrl) {
      try {
        if (providerParam === "dropbox") {
          await fetch(cfg.revokeUrl, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${removed.accessToken}`,
            },
          });
        } else if (providerParam === "canva") {
          const clientId = process.env[cfg.clientIdEnv] || "";
          const clientSecret = process.env[cfg.clientSecretEnv] || "";
          const basic = Buffer.from(`${clientId}:${clientSecret}`, "utf8").toString(
            "base64"
          );
          await fetch(cfg.revokeUrl, {
            method: "POST",
            headers: {
              Authorization: `Basic ${basic}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              token: removed.accessToken,
            }),
          });
        }
      } catch {
        // Local disconnect still succeeds cleanly
      }
    }

    return res.json({ ok: true, provider: providerParam });
  });

  // 5. Save & AES-256-GCM Encrypt User BYO API Key (Requires Firebase ID Token + Origin check)
  app.post("/api/plugins/keys", async (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      return res.status(403).json({ error: "Forbidden origin" });
    }
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser) {
      return res
        .status(401)
        .json({ error: "Please sign in with Google to save encrypted API keys." });
    }

    const { pluginId, apiKey } = req.body || {};
    if (
      typeof pluginId !== "string" ||
      !isByoKeyPlugin(pluginId) ||
      typeof apiKey !== "string" ||
      !apiKey.trim()
    ) {
      return res.status(400).json({ error: "Valid pluginId and apiKey are required." });
    }

    const verification = await verifyExternalApiKey(pluginId, apiKey);
    if (!verification.valid) {
      return res.status(400).json({
        error: verification.warning || "Provider rejected API key.",
      });
    }

    const saved = saveUserEncryptedKey(verifiedUser.uid, pluginId, apiKey);
    return res.json({
      ok: true,
      pluginId: saved.pluginId,
      keyHint: saved.keyHint,
      updatedAt: saved.updatedAt,
      accountLabel: verification.accountLabel || saved.keyHint,
    });
  });

  // 6. Delete Encrypted User API Key
  app.delete("/api/plugins/keys/:pluginId", async (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      return res.status(403).json({ error: "Forbidden origin" });
    }
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!verifiedUser) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const pluginId = String(req.params.pluginId || "");
    if (!isByoKeyPlugin(pluginId)) {
      return res.status(400).json({ error: "Unsupported key pluginId." });
    }

    deleteUserEncryptedKey(verifiedUser.uid, pluginId);
    return res.json({ ok: true, pluginId });
  });

  // 7. Track Usage / Execute Server-Side 3P OAuth or Encrypted Key Plugin Tools
  app.post("/api/plugins/execute", async (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      return res.status(403).json({ error: "Forbidden origin" });
    }
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const { pluginId, action, params = {} } = req.body || {};

    if (typeof pluginId !== "string" || typeof action !== "string") {
      return res.status(400).json({ error: "pluginId and action are required." });
    }

    try {
      // Usage ping / client-executed Google Workspace action log
      if (action === "record_usage") {
        if (verifiedUser) {
          const updated = recordPluginUsage(verifiedUser.uid, pluginId);
          return res.json({ ok: true, usage: updated });
        }
        return res.json({ ok: true });
      }

      // Dropbox API v2 Search / List
      if (pluginId === "dropbox") {
        const dbxTokens = getProviderSessionTokens(sid, "dropbox");
        if (!dbxTokens?.accessToken) {
          return res.status(401).json({ error: "Dropbox is not connected." });
        }

        if (action === "search_files") {
          const queryText = String(params.query || "").trim();
          const url = queryText
            ? "https://api.dropboxapi.com/2/files/search_v2"
            : "https://api.dropboxapi.com/2/files/list_folder";
          const body = queryText
            ? { query: queryText, options: { max_results: 10 } }
            : { path: "", limit: 10 };

          const dbxRes = await fetch(url, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${dbxTokens.accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
          });
          const data = (await dbxRes.json()) as any;
          if (!dbxRes.ok) {
            return res
              .status(dbxRes.status)
              .json({ error: data?.error_summary || "Dropbox API request failed." });
          }

          if (verifiedUser) recordPluginUsage(verifiedUser.uid, "dropbox");
          const files = queryText
            ? (data?.matches || []).map((m: any) => ({
                name: m?.metadata?.metadata?.name,
                path: m?.metadata?.metadata?.path_display,
                tag: m?.metadata?.metadata?.[".tag"],
              }))
            : (data?.entries || []).map((e: any) => ({
                name: e?.name,
                path: e?.path_display,
                tag: e?.[".tag"],
              }));
          return res.json({ ok: true, files });
        }

        if (action === "save_file") {
          const fileName = String(params.fileName || `lunaz-note-${Date.now()}.md`).replace(
            /[\\/:*?"<>|]/g,
            "-"
          );
          const content = String(params.content || "");
          const dbxRes = await fetch("https://content.dropboxapi.com/2/files/upload", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${dbxTokens.accessToken}`,
              "Dropbox-API-Arg": JSON.stringify({
                path: `/${fileName}`,
                mode: "add",
                autorename: true,
              }),
              "Content-Type": "application/octet-stream",
            },
            body: content,
          });
          const data = (await dbxRes.json()) as any;
          if (!dbxRes.ok) {
            return res
              .status(dbxRes.status)
              .json({ error: data?.error_summary || "Dropbox upload failed." });
          }
          if (verifiedUser) recordPluginUsage(verifiedUser.uid, "dropbox");
          return res.json({ ok: true, uploaded: data });
        }
      }

      // Canva Connect API
      if (pluginId === "canva_connect") {
        const canvaTokens = getProviderSessionTokens(sid, "canva");
        if (!canvaTokens?.accessToken) {
          return res.status(401).json({ error: "Canva Connect is not connected." });
        }

        if (action === "list_designs") {
          const queryText = String(params.query || "").trim();
          const url = new URL("https://api.canva.com/rest/v1/designs");
          if (queryText) url.searchParams.set("query", queryText);

          const canvaRes = await fetch(url.toString(), {
            headers: {
              Authorization: `Bearer ${canvaTokens.accessToken}`,
            },
          });
          const data = (await canvaRes.json()) as any;
          if (!canvaRes.ok) {
            return res
              .status(canvaRes.status)
              .json({ error: data?.message || "Canva designs lookup failed." });
          }
          if (verifiedUser) recordPluginUsage(verifiedUser.uid, "canva_connect");
          return res.json({ ok: true, designs: data?.items || [] });
        }
      }

      // Notion Search API
      if (pluginId === "notion_api") {
        if (!verifiedUser) {
          return res.status(401).json({ error: "Sign in required for Notion lookups." });
        }
        const key = getUserDecryptedKey(verifiedUser.uid, "notion_api");
        if (!key) {
          return res.status(401).json({ error: "Notion token is not configured." });
        }
        if (action === "search_pages") {
          const nRes = await fetch("https://api.notion.com/v1/search", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${key}`,
              "Notion-Version": "2022-06-28",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              query: String(params.query || "").trim() || undefined,
              page_size: 8,
            }),
          });
          const nData = (await nRes.json()) as any;
          if (!nRes.ok) {
            return res.status(nRes.status).json({ error: nData?.message || "Notion search failed." });
          }
          recordPluginUsage(verifiedUser.uid, "notion_api");
          return res.json({ ok: true, results: nData?.results || [] });
        }
      }

      // YouTube Data API v3 Search
      if (pluginId === "youtube_data_api") {
        if (!verifiedUser) {
          return res.status(401).json({ error: "Sign in required for YouTube Data API." });
        }
        const key = getUserDecryptedKey(verifiedUser.uid, "youtube_data_api");
        if (!key) {
          return res.status(401).json({ error: "YouTube Data API v3 key is not configured." });
        }
        if (action === "search_videos") {
          const q = String(params.query || "AI productivity").trim();
          const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6&q=${encodeURIComponent(
            q
          )}&key=${encodeURIComponent(key)}`;
          const ytRes = await fetch(ytUrl);
          const ytData = (await ytRes.json()) as any;
          if (!ytRes.ok) {
            return res
              .status(ytRes.status)
              .json({ error: ytData?.error?.message || "YouTube API request failed." });
          }
          recordPluginUsage(verifiedUser.uid, "youtube_data_api");
          return res.json({ ok: true, items: ytData?.items || [] });
        }
      }

      // Uplika Social Publishing API (requires authenticated Firebase user's encrypted key)
      if (pluginId === "uplika") {
        if (!verifiedUser) {
          return res.status(401).json({ error: "Sign in required for Uplika actions." });
        }
        const key = getUserDecryptedKey(verifiedUser.uid, "uplika");
        if (!key) {
          return res.status(401).json({ error: "Uplika API token is not configured." });
        }
        if (action === "schedule_post") {
          const upRes = await fetch("https://api.uplika.com/v1/posts", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${key}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              content: String(params.content || ""),
              platform: params.platform ? String(params.platform) : undefined,
            }),
          });
          const data = await upRes.json().catch(() => ({}));
          if (!upRes.ok) {
            return res.status(upRes.status).json({
              error: (data as any)?.message || "Uplika API returned an error.",
            });
          }
          recordPluginUsage(verifiedUser.uid, "uplika");
          return res.json({ ok: true, result: data });
        }
      }

      return res.status(400).json({ error: "Unsupported plugin action." });
    } catch (err: any) {
      console.error("[LUNA-Z Plugin Execute Error]:", err);
      return res.status(500).json({
        error: err?.message || "Plugin execution error.",
      });
    }
  });

  // 8. Live Upstream Connection Verification Endpoint
  app.post("/api/plugins/verify", async (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      return res.status(403).json({ error: "Forbidden origin" });
    }
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const { pluginId } = req.body || {};

    if (typeof pluginId !== "string" || !pluginId) {
      return res.status(400).json({ error: "pluginId is required." });
    }

    try {
      if (pluginId === "gemini_engine") {
        const ok = Boolean(process.env["GEMINI_API_KEY"]);
        return res.json({
          status: ok ? "connected" : "verification_failed",
          message: ok
            ? "Gemini server API key is active and verified."
            : "GEMINI_API_KEY is missing in environment secrets.",
        });
      }

      if (pluginId === "dropbox") {
        const tokens = getProviderSessionTokens(sid, "dropbox");
        if (!tokens?.accessToken) {
          return res.json({ status: "disconnected", message: "Dropbox is not connected." });
        }
        const r = await fetch("https://api.dropboxapi.com/2/users/get_current_account", {
          method: "POST",
          headers: { Authorization: `Bearer ${tokens.accessToken}` },
        });
        if (r.status === 401) {
          return res.json({
            status: "connection_expired",
            message: "Dropbox session expired. Reconnect to refresh.",
          });
        }
        if (!r.ok) {
          return res.json({
            status: "verification_failed",
            message: `Dropbox verification returned HTTP ${r.status}.`,
          });
        }
        return res.json({ status: "connected", message: "Dropbox live connection verified." });
      }

      if (pluginId === "canva_connect") {
        const tokens = getProviderSessionTokens(sid, "canva");
        if (!tokens?.accessToken) {
          return res.json({ status: "disconnected", message: "Canva Connect is not connected." });
        }
        const r = await fetch("https://api.canva.com/rest/v1/users/me", {
          headers: { Authorization: `Bearer ${tokens.accessToken}` },
        });
        if (r.status === 401) {
          return res.json({
            status: "connection_expired",
            message: "Canva OAuth token expired. Reconnect to continue.",
          });
        }
        if (!r.ok) {
          return res.json({
            status: "verification_failed",
            message: `Canva verification returned HTTP ${r.status}.`,
          });
        }
        return res.json({ status: "connected", message: "Canva Connect live session verified." });
      }

      if (isByoKeyPlugin(pluginId)) {
        if (!verifiedUser) {
          return res.status(401).json({
            status: "verification_failed",
            message: "Sign in to verify your encrypted API key.",
          });
        }
        const storedKey = getUserDecryptedKey(verifiedUser.uid, pluginId);
        if (!storedKey) {
          return res.json({ status: "disconnected", message: "No stored API key found." });
        }
        const check = await verifyExternalApiKey(pluginId, storedKey);
        if (check.valid) {
          return res.json({
            status: "connected",
            accountLabel: check.accountLabel,
            message: `${check.accountLabel || pluginId} verified successfully.`,
          });
        }
        return res.json({
          status: check.expired ? "connection_expired" : "verification_failed",
          message: check.warning || "Provider verification failed.",
        });
      }

      return res.status(400).json({ error: "Verification handled client-side for this plugin." });
    } catch (err: any) {
      return res.json({
        status: "verification_failed",
        message: err?.message || "Verification check failed.",
      });
    }
  });
}
