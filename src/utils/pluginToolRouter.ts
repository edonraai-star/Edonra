import { PendingToolAction, WebSource } from '../types';
import {
  createGoogleCalendarEvent,
  createGoogleDocDocument,
  createGoogleDriveFile,
  createGoogleTask,
  executeNotionSearch,
  executeYouTubeSearch,
  hasGoogleWorkspaceScopes,
  listGoogleCalendarEvents,
  listGoogleChatSpaces,
  listGoogleTasks,
  postGoogleChatMessage,
  recordPluginUsageClient,
  searchGmailMessages,
  searchGoogleDriveFiles,
  sendGmailMessage,
  ServerPluginStatusResponse,
} from './workspacePluginService';
import { auth } from '../firebase';

export interface PluginRouteAnalysis {
  pluginContextSummary: string;
  autoUsedPlugins: string[];
  sources: WebSource[];
  pendingApprovalAction: PendingToolAction | null;
  unconnectedHintPlugin?: { id: string; name: string } | null;
  suggestMapsExplorer?: { query: string } | null;
}

function extractQuotedOrAfter(text: string, fallback: string): string {
  const quoted = text.match(/["“']([^"”']+)["”']/);
  if (quoted && quoted[1]) return quoted[1].trim();
  return fallback;
}

export async function routePluginsForUserPrompt(
  prompt: string,
  serverStatus: ServerPluginStatusResponse | null
): Promise<PluginRouteAnalysis> {
  const lower = prompt.toLowerCase();
  const autoUsedPlugins: string[] = [];
  const contextBlocks: string[] = [];
  const sources: WebSource[] = [];
  let pendingApprovalAction: PendingToolAction | null = null;
  let unconnectedHintPlugin: { id: string; name: string } | null = null;
  let suggestMapsExplorer: { query: string } | null = null;

  // -------------------------------------------------------------
  // 1. WRITE / MUTATING INTENTS (STRICT APPROVAL REQUIRED - NEVER AUTO-RUN)
  // -------------------------------------------------------------
  const wantsSendEmail =
    /\b(send|write|compose|reply|email|mail)\b/.test(lower) &&
    (/\b(gmail|email|mail|@)\b/.test(lower) || /\bto\s+[\w.+-]+@[\w.-]+/.test(lower));

  const wantsCreateCalendar =
    /\b(add|schedule|create|book|set)\b/.test(lower) &&
    /\b(calendar|event|meeting|exam|study session|reminder)\b/.test(lower);

  const wantsCreateTask =
    /\b(add|create|save|put)\b/.test(lower) &&
    /\b(google task|tasks list|my tasks|todo)\b/.test(lower);

  const wantsCreateDoc =
    /\b(create|save|export|make|write)\b/.test(lower) &&
    /\b(google doc|google document|docs)\b/.test(lower);

  const wantsSaveDrive =
    /\b(upload|save|create|export)\b/.test(lower) &&
    /\b(google drive|to drive|in drive)\b/.test(lower);

  const wantsUplikaPost =
    /\b(post|publish|schedule)\b/.test(lower) &&
    /\b(uplika|social|bluesky|threads|discord)\b/.test(lower);

  const wantsDropboxSave =
    /\b(save|upload|export)\b/.test(lower) && /\bdropbox\b/.test(lower);

  if (wantsSendEmail) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/gmail.send'])) {
      const emailMatch = prompt.match(/[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/);
      pendingApprovalAction = {
        id: `act_${Date.now()}`,
        pluginId: 'gmail',
        pluginName: 'Gmail',
        actionType: 'gmail_send',
        actionTitle: 'Send Email via Gmail',
        targetSummary: emailMatch ? `Recipient: ${emailMatch[0]}` : 'Review recipient, subject & body',
        payload: {
          to: emailMatch ? emailMatch[0] : '',
          subject: 'Note from LUNA Z',
          body: extractQuotedOrAfter(prompt, prompt),
        },
        originalUserPrompt: prompt,
        createdAt: Date.now(),
      };
    } else {
      unconnectedHintPlugin = { id: 'gmail', name: 'Gmail' };
    }
  } else if (wantsCreateCalendar) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/calendar.events'])) {
      const tomorrowStart = new Date(Date.now() + 24 * 60 * 60 * 1000);
      tomorrowStart.setHours(18, 0, 0, 0);
      const tomorrowEnd = new Date(tomorrowStart.getTime() + 60 * 60 * 1000);
      pendingApprovalAction = {
        id: `act_${Date.now()}`,
        pluginId: 'google_calendar',
        pluginName: 'Google Calendar',
        actionType: 'calendar_create_event',
        actionTitle: 'Schedule Google Calendar Event',
        targetSummary: 'Creates an event on your primary Google Calendar',
        payload: {
          summary: extractQuotedOrAfter(prompt, 'LUNA Z Scheduled Session'),
          startIso: tomorrowStart.toISOString(),
          endIso: tomorrowEnd.toISOString(),
          description: `Scheduled from LUNA Z request: ${prompt}`,
        },
        originalUserPrompt: prompt,
        createdAt: Date.now(),
      };
    } else {
      unconnectedHintPlugin = { id: 'google_calendar', name: 'Google Calendar' };
    }
  } else if (wantsCreateTask) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/tasks'])) {
      pendingApprovalAction = {
        id: `act_${Date.now()}`,
        pluginId: 'google_tasks',
        pluginName: 'Google Tasks',
        actionType: 'tasks_create',
        actionTitle: 'Create Google Task',
        targetSummary: 'Adds a new task to your default Google Tasks list',
        payload: {
          title: extractQuotedOrAfter(prompt, prompt.replace(/add|create|to google tasks?/gi, '').trim() || 'Study Revision'),
          notes: 'Created via LUNA Z Assistant',
        },
        originalUserPrompt: prompt,
        createdAt: Date.now(),
      };
    } else {
      unconnectedHintPlugin = { id: 'google_tasks', name: 'Google Tasks' };
    }
  } else if (wantsCreateDoc) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/documents'])) {
      pendingApprovalAction = {
        id: `act_${Date.now()}`,
        pluginId: 'google_docs',
        pluginName: 'Google Docs',
        actionType: 'docs_create',
        actionTitle: 'Create Google Doc',
        targetSummary: 'Creates a new Google Document in your account',
        payload: {
          title: extractQuotedOrAfter(prompt, `LUNA Z Notes (${new Date().toLocaleDateString()})`),
          content: prompt,
        },
        originalUserPrompt: prompt,
        createdAt: Date.now(),
      };
    } else {
      unconnectedHintPlugin = { id: 'google_docs', name: 'Google Docs' };
    }
  } else if (wantsSaveDrive) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/drive.file'])) {
      pendingApprovalAction = {
        id: `act_${Date.now()}`,
        pluginId: 'google_drive',
        pluginName: 'Google Drive',
        actionType: 'drive_create_file',
        actionTitle: 'Save File to Google Drive',
        targetSummary: 'Uploads a new note/file into your Google Drive',
        payload: {
          fileName: `LUNA-Z-Notes-${Date.now()}.txt`,
          content: prompt,
        },
        originalUserPrompt: prompt,
        createdAt: Date.now(),
      };
    } else {
      unconnectedHintPlugin = { id: 'google_drive', name: 'Google Drive' };
    }
  } else if (wantsUplikaPost) {
    if (serverStatus?.apiKeys?.['uplika']) {
      pendingApprovalAction = {
        id: `act_${Date.now()}`,
        pluginId: 'uplika',
        pluginName: 'Uplika AI Publishing',
        actionType: 'uplika_schedule_post',
        actionTitle: 'Publish / Schedule Post on Uplika',
        targetSummary: 'Sends post payload to your connected Uplika channels',
        payload: {
          content: extractQuotedOrAfter(prompt, prompt),
          platform: 'all',
        },
        originalUserPrompt: prompt,
        createdAt: Date.now(),
      };
    } else {
      unconnectedHintPlugin = { id: 'uplika', name: 'Uplika AI Publishing' };
    }
  } else if (wantsDropboxSave) {
    if (serverStatus?.oauth3pStatus?.dropbox?.connected) {
      pendingApprovalAction = {
        id: `act_${Date.now()}`,
        pluginId: 'dropbox',
        pluginName: 'Dropbox',
        actionType: 'dropbox_save_file',
        actionTitle: 'Save File to Dropbox',
        targetSummary: 'Creates a markdown file inside your Dropbox root folder',
        payload: {
          fileName: `LUNA-Z-Notes-${Date.now()}.md`,
          content: prompt,
        },
        originalUserPrompt: prompt,
        createdAt: Date.now(),
      };
    } else {
      unconnectedHintPlugin = { id: 'dropbox', name: 'Dropbox' };
    }
  }

  // -------------------------------------------------------------
  // 2. READ-ONLY AUTO-DISCOVERY & LOOKUPS (ALWAYS SAFE TO AUTO-RUN)
  // -------------------------------------------------------------
  const wantsDriveRead =
    !wantsSaveDrive && /\b(drive|google drive|pdf in drive|my files in drive|find my file)\b/.test(lower);
  const wantsGmailRead =
    !wantsSendEmail && /\b(gmail|inbox|my emails|latest email|unread email|check email)\b/.test(lower);
  const wantsCalendarRead =
    !wantsCreateCalendar && /\b(calendar|upcoming event|my schedule|this week|tomorrow's schedule)\b/.test(lower);
  const wantsTasksRead =
    !wantsCreateTask && /\b(google task|my tasks|todo list|pending tasks)\b/.test(lower);
  const wantsChatRead = /\b(google chat|chat spaces|workspace spaces)\b/.test(lower);
  const wantsDropboxRead =
    !wantsDropboxSave && /\bdropbox\b/.test(lower);
  const wantsCanvaRead = /\b(canva|my designs|canva templates)\b/.test(lower);
  const wantsNotionRead = /\b(notion|my notion|notion page|notion database)\b/.test(lower);
  const wantsYouTubeRead = /\b(youtube videos?|search youtube|find on youtube|youtube channel)\b/.test(lower);
  const wantsMapsSearch =
    /\b(nearby|near me|google map|map of|libraries in|study cafe|library near|bookstore near|find .* near)\b/.test(
      lower
    );

  if (wantsMapsSearch) {
    suggestMapsExplorer = { query: prompt };
  }

  if (wantsDriveRead) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/drive.readonly'])) {
      try {
        const cleanedQ = prompt
          .replace(/find|search|in|my|google|drive|files?|please|show/gi, ' ')
          .trim()
          .split(/\s+/)
          .slice(0, 3)
          .join(' ');
        const files = await searchGoogleDriveFiles(cleanedQ);
        autoUsedPlugins.push('Google Drive');
        if (files.length > 0) {
          contextBlocks.push(
            `[Google Drive Live Files]\n` +
              files
                .map(
                  (f) =>
                    `- ${f.name} (${f.mimeType})${f.webViewLink ? ` — ${f.webViewLink}` : ''}`
                )
                .join('\n')
          );
          files.forEach((f) => {
            if (f.webViewLink) {
              sources.push({
                title: f.name,
                url: f.webViewLink,
                domain: 'drive.google.com',
              });
            }
          });
        } else {
          contextBlocks.push('[Google Drive Live Files]\nNo matching files found.');
        }
      } catch (e: any) {
        contextBlocks.push(`[Google Drive Error]: ${e?.message || 'Unable to query Drive.'}`);
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'google_drive', name: 'Google Drive' };
    }
  }

  if (wantsGmailRead) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/gmail.readonly'])) {
      try {
        const cleanedQ = prompt
          .replace(/check|read|find|search|my|gmail|emails?|inbox|latest|please/gi, ' ')
          .trim();
        const emails = await searchGmailMessages(cleanedQ);
        autoUsedPlugins.push('Gmail');
        if (emails.length > 0) {
          contextBlocks.push(
            `[Gmail Live Inbox Results]\n` +
              emails
                .map(
                  (m) =>
                    `- Subject: "${m.subject}" | From: ${m.from} | Snippet: ${m.snippet}`
                )
                .join('\n')
          );
        } else {
          contextBlocks.push('[Gmail Live Inbox Results]\nNo matching emails found.');
        }
      } catch (e: any) {
        contextBlocks.push(`[Gmail Error]: ${e?.message || 'Unable to read Gmail.'}`);
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'gmail', name: 'Gmail' };
    }
  }

  if (wantsCalendarRead) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/calendar.readonly'])) {
      try {
        const events = await listGoogleCalendarEvents();
        autoUsedPlugins.push('Google Calendar');
        if (events.length > 0) {
          contextBlocks.push(
            `[Google Calendar Upcoming 7 Days]\n` +
              events
                .map((ev) => `- ${ev.summary} (${ev.start} → ${ev.end})`)
                .join('\n')
          );
        } else {
          contextBlocks.push('[Google Calendar Upcoming 7 Days]\nNo events found.');
        }
      } catch (e: any) {
        contextBlocks.push(`[Google Calendar Error]: ${e?.message || 'Unable to read Calendar.'}`);
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'google_calendar', name: 'Google Calendar' };
    }
  }

  if (wantsTasksRead) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/tasks'])) {
      try {
        const tasks = await listGoogleTasks();
        autoUsedPlugins.push('Google Tasks');
        contextBlocks.push(
          tasks.length > 0
            ? `[Google Tasks Pending Items]\n` + tasks.map((t) => `- ${t.title}`).join('\n')
            : '[Google Tasks Pending Items]\nNo pending tasks.'
        );
      } catch (e: any) {
        contextBlocks.push(`[Google Tasks Error]: ${e?.message || 'Unable to read Tasks.'}`);
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'google_tasks', name: 'Google Tasks' };
    }
  }

  if (wantsChatRead) {
    if (hasGoogleWorkspaceScopes(['https://www.googleapis.com/auth/chat.spaces.readonly'])) {
      try {
        const spaces = await listGoogleChatSpaces();
        autoUsedPlugins.push('Google Chat');
        contextBlocks.push(
          spaces.length > 0
            ? `[Google Chat Spaces]\n` + spaces.map((s) => `- ${s.displayName} (${s.name})`).join('\n')
            : '[Google Chat Spaces]\nNo accessible Chat spaces found.'
        );
      } catch (e: any) {
        contextBlocks.push(`[Google Chat Error]: ${e?.message || 'Unable to list Chat spaces.'}`);
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'google_chat', name: 'Google Chat' };
    }
  }

  if (wantsDropboxRead) {
    if (serverStatus?.oauth3pStatus?.dropbox?.connected) {
      try {
        const res = await fetch('/api/plugins/execute', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pluginId: 'dropbox',
            action: 'search_files',
            params: { query: prompt.replace(/dropbox|search|find|files?|my/gi, ' ').trim() },
          }),
        });
        const data = (await res.json()) as any;
        if (res.ok && Array.isArray(data?.files)) {
          autoUsedPlugins.push('Dropbox');
          contextBlocks.push(
            `[Dropbox Files]\n` +
              data.files.map((f: any) => `- ${f.name} (${f.path || f.tag})`).join('\n')
          );
        }
      } catch {
        // Ignore transient Dropbox failure
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'dropbox', name: 'Dropbox' };
    }
  }

  if (wantsCanvaRead) {
    if (serverStatus?.oauth3pStatus?.canva?.connected) {
      try {
        const res = await fetch('/api/plugins/execute', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pluginId: 'canva_connect',
            action: 'list_designs',
            params: {},
          }),
        });
        const data = (await res.json()) as any;
        if (res.ok && Array.isArray(data?.designs)) {
          autoUsedPlugins.push('Canva Connect');
          contextBlocks.push(
            `[Canva Recent Designs]\n` +
              data.designs
                .slice(0, 8)
                .map((d: any) => `- ${d.title || d.id}`)
                .join('\n')
          );
        }
      } catch {
        // Non-fatal
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'canva_connect', name: 'Canva Connect API' };
    }
  }

  if (wantsNotionRead) {
    if (serverStatus?.apiKeys?.notion_api?.keyHint) {
      try {
        const cleanedQ = prompt.replace(/notion|search|find|pages?|databases?|my/gi, ' ').trim();
        const pages = await executeNotionSearch(cleanedQ);
        autoUsedPlugins.push('Notion');
        if (pages.length > 0) {
          contextBlocks.push(
            `[Notion Pages]\n` +
              pages.map((p) => `- ${p.title}${p.url ? ` — ${p.url}` : ''}`).join('\n')
          );
          pages.forEach((p) => {
            if (p.url) {
              sources.push({ title: p.title, url: p.url, domain: 'notion.so' });
            }
          });
        }
      } catch {
        // Non-fatal Notion lookup
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'notion_api', name: 'Notion' };
    }
  }

  if (wantsYouTubeRead) {
    if (serverStatus?.apiKeys?.youtube_data_api?.keyHint) {
      try {
        const cleanedQ = prompt
          .replace(/search|find|videos?|on|youtube|channels?/gi, ' ')
          .trim() || prompt;
        const videos = await executeYouTubeSearch(cleanedQ);
        autoUsedPlugins.push('YouTube Data API v3');
        if (videos.length > 0) {
          contextBlocks.push(
            `[YouTube Search Results]\n` +
              videos.map((v) => `- ${v.title} (${v.channelTitle}) — ${v.url}`).join('\n')
          );
          videos.forEach((v) => {
            sources.push({ title: v.title, url: v.url, domain: 'youtube.com' });
          });
        }
      } catch {
        // Non-fatal YouTube lookup
      }
    } else if (!unconnectedHintPlugin) {
      unconnectedHintPlugin = { id: 'youtube_data_api', name: 'YouTube Data API v3' };
    }
  }

  return {
    pluginContextSummary: contextBlocks.join('\n\n'),
    autoUsedPlugins,
    sources,
    pendingApprovalAction,
    unconnectedHintPlugin,
    suggestMapsExplorer,
  };
}

export async function executeApprovedToolAction(action: PendingToolAction): Promise<string> {
  const { actionType, payload } = action;
  const uid = auth.currentUser?.uid || null;

  switch (actionType) {
    case 'gmail_send': {
      const to = (payload.to || '').trim();
      const subject = (payload.subject || 'LUNA Z Note').trim();
      const body = (payload.body || '').trim();
      if (!to) throw new Error('Recipient email address is required.');
      const res = await sendGmailMessage(to, subject, body);
      return `Email sent via Gmail to **${to}** (Message ID: \`${res.id}\`).`;
    }
    case 'calendar_create_event': {
      const res = await createGoogleCalendarEvent({
        summary: payload.summary || 'Study Session',
        startIso: payload.startIso,
        endIso: payload.endIso,
        description: payload.description,
      });
      return `Calendar event **"${res.summary}"** scheduled!${
        res.htmlLink ? ` [Open in Google Calendar](${res.htmlLink})` : ''
      }`;
    }
    case 'drive_create_file': {
      const res = await createGoogleDriveFile(
        payload.fileName || `LUNA-Z-Note-${Date.now()}.txt`,
        payload.content || ''
      );
      return `Saved **"${res.name}"** to your Google Drive!${
        res.webViewLink ? ` [Open in Google Drive](${res.webViewLink})` : ''
      }`;
    }
    case 'docs_create': {
      const res = await createGoogleDocDocument(
        payload.title || 'LUNA Z Document',
        payload.content || ''
      );
      return `Created Google Doc **"${res.title}"**! [Open Document](${res.url})`;
    }
    case 'tasks_create': {
      const res = await createGoogleTask(payload.title || 'Study Task', payload.notes);
      return `Added **"${res.title}"** to your Google Tasks checklist.`;
    }
    case 'chat_post_message': {
      await postGoogleChatMessage(payload.spaceName || '', payload.text || '');
      return `Posted approved message to Google Chat space \`${payload.spaceName}\`.`;
    }
    case 'uplika_schedule_post': {
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      const res = await fetch('/api/plugins/execute', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          pluginId: 'uplika',
          action: 'schedule_post',
          params: payload,
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || 'Uplika request failed.');
      return `Uplika post request submitted successfully.`;
    }
    case 'dropbox_save_file': {
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      const res = await fetch('/api/plugins/execute', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          pluginId: 'dropbox',
          action: 'save_file',
          params: payload,
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || 'Dropbox save failed.');
      void recordPluginUsageClient('dropbox', uid);
      return `Saved file **${data?.uploaded?.name || payload.fileName}** to your Dropbox!`;
    }
    default:
      throw new Error('Unsupported tool approval action.');
  }
}
