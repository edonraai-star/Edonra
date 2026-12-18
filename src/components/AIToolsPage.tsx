import React, { useState, useRef } from 'react';
import {
  PenTool,
  Globe,
  FileText,
  AlignLeft,
  Image as ImageIcon,
  Film,
  Youtube,
  LayoutTemplate,
  CalendarDays,
  Code2,
  Languages,
  GraduationCap,
  Mail,
  Search,
  Mic,
  Sparkles,
  Loader2,
  Upload,
  Copy,
  Check,
  Download,
  Volume2,
  ExternalLink,
  ArrowLeft,
  Send,
  AlertCircle,
} from 'lucide-react';
import { MessageAttachment, WebSource } from '../types';
import { processAttachmentFile } from '../utils/fileUtils';
import { generateAIImage } from '../utils/imageGenUtils';
import { getChatSettings } from '../utils/userSettingsService';
import { geminiVoiceEngine } from '../utils/geminiVoiceEngine';
import { auth } from '../firebase';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export type AIToolId =
  | 'writing'
  | 'research'
  | 'pdf_analyzer'
  | 'summarizer'
  | 'image_generator'
  | 'video_assistant'
  | 'youtube_script'
  | 'thumbnail_assistant'
  | 'content_planner'
  | 'coding_assistant'
  | 'translation'
  | 'study_assistant'
  | 'email_assistant'
  | 'smart_search'
  | 'voice_assistant';

interface ToolMeta {
  id: AIToolId;
  name: string;
  shortDesc: string;
  category: string;
  icon: React.FC<{ className?: string }>;
  placeholder: string;
}

export const AI_TOOLS_LIST: ToolMeta[] = [
  {
    id: 'writing',
    name: 'AI Writing Assistant',
    shortDesc: 'Draft articles, essays, posts & clear rewrites.',
    category: 'Writing',
    icon: PenTool,
    placeholder: 'Describe what you want to write (e.g., LinkedIn post about AI productivity tools)...',
  },
  {
    id: 'research',
    name: 'AI Research Assistant',
    shortDesc: 'Deep web-grounded research with clickable sources.',
    category: 'Research',
    icon: Globe,
    placeholder: 'Ask a research question requiring verified live web facts & citations...',
  },
  {
    id: 'pdf_analyzer',
    name: 'PDF Analyzer',
    shortDesc: 'Upload PDFs for extraction, Q&A & key insights.',
    category: 'Documents',
    icon: FileText,
    placeholder: 'Ask a question or leave blank for a full structured PDF breakdown...',
  },
  {
    id: 'summarizer',
    name: 'Document Summarizer',
    shortDesc: 'Turn long DOCX, CSV, TXT, or pasted text into notes.',
    category: 'Documents',
    icon: AlignLeft,
    placeholder: 'Paste long text here or upload a TXT/DOCX/PDF/CSV file above...',
  },
  {
    id: 'image_generator',
    name: 'AI Image Generator',
    shortDesc: 'Create high-res visuals & diagrams via Gemini Image.',
    category: 'Creative',
    icon: ImageIcon,
    placeholder: 'Describe the image or educational diagram to generate...',
  },
  {
    id: 'video_assistant',
    name: 'AI Video Assistant',
    shortDesc: 'Scene storyboards & Veo shot prompts.',
    category: 'Creative',
    icon: Film,
    placeholder: 'Describe your video concept, duration, and visual style...',
  },
  {
    id: 'youtube_script',
    name: 'YouTube Script Generator',
    shortDesc: 'Hooks, full scripts, B-roll cues & retention pacing.',
    category: 'YouTube',
    icon: Youtube,
    placeholder: 'Enter video topic & target audience (e.g., How Vector Databases Work in 8 mins)...',
  },
  {
    id: 'thumbnail_assistant',
    name: 'Thumbnail Assistant',
    shortDesc: 'High-CTR title hooks + real 16:9 thumbnail preview.',
    category: 'YouTube',
    icon: LayoutTemplate,
    placeholder: 'Enter video topic to generate clickable titles and a 16:9 thumbnail image...',
  },
  {
    id: 'content_planner',
    name: 'Content Planner',
    shortDesc: 'Weekly multi-channel content calendars & ideas.',
    category: 'Productivity',
    icon: CalendarDays,
    placeholder: 'Enter your niche, target platforms, and weekly posting frequency...',
  },
  {
    id: 'coding_assistant',
    name: 'Coding Assistant',
    shortDesc: 'Write, debug, optimize & explain production code.',
    category: 'Engineering',
    icon: Code2,
    placeholder: 'Paste buggy code or describe the function/API/SQL query to build...',
  },
  {
    id: 'translation',
    name: 'Translation Assistant',
    shortDesc: 'Natural English, Hindi, Bhojpuri & Hinglish translation.',
    category: 'Languages',
    icon: Languages,
    placeholder: 'Enter text to translate accurately across English, Hindi, Bhojpuri, or other languages...',
  },
  {
    id: 'study_assistant',
    name: 'Study Assistant',
    shortDesc: 'Concept explanations, MCQs, revision notes & flashcards.',
    category: 'Learning',
    icon: GraduationCap,
    placeholder: 'Enter a chapter or topic (e.g., Electrostatics Gauss Law class 12)...',
  },
  {
    id: 'email_assistant',
    name: 'Email Assistant',
    shortDesc: 'Draft crisp emails & hand off to Gmail with approval.',
    category: 'Productivity',
    icon: Mail,
    placeholder: 'Describe who you are emailing and the purpose (e.g., Internship follow-up to professor)...',
  },
  {
    id: 'smart_search',
    name: 'Smart Web Search',
    shortDesc: 'Fast real-time fact lookups with source links.',
    category: 'Research',
    icon: Search,
    placeholder: 'Search latest news, documentation, pricing, or live facts...',
  },
  {
    id: 'voice_assistant',
    name: 'Voice Assistant',
    shortDesc: 'Real-time Hindi, English & Bhojpuri voice conversation.',
    category: 'Voice',
    icon: Mic,
    placeholder: 'Enter a phrase to hear LUNA Z speak aloud or launch full voice mode...',
  },
];

interface AIToolsPageProps {
  userId?: string | null;
  onOpenVoice: () => void;
  onOpenStudyPlanner: () => void;
  onOpenMyGoals: () => void;
  onSendToChat: (prompt: string) => void;
}

export const AIToolsPage: React.FC<AIToolsPageProps> = React.memo(
  ({ userId, onOpenVoice, onOpenStudyPlanner, onOpenMyGoals, onSendToChat }) => {
    const [activeToolId, setActiveToolId] = useState<AIToolId | null>(null);
    const [promptInput, setPromptInput] = useState('');
    const [secondaryOption, setSecondaryOption] = useState('Professional');
    const [targetLang, setTargetLang] = useState('Hindi');
    const [codeLang, setCodeLang] = useState('TypeScript');
    const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3'>('16:9');
    const [recipientEmail, setRecipientEmail] = useState('');

    const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
    const [isRunning, setIsRunning] = useState(false);
    const [outputText, setOutputText] = useState('');
    const [outputImageUrl, setOutputImageUrl] = useState<string | null>(null);
    const [sources, setSources] = useState<WebSource[]>([]);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const abortRef = useRef<AbortController | null>(null);

    const activeTool = activeToolId ? AI_TOOLS_LIST.find((t) => t.id === activeToolId) || null : null;

    const handleSelectTool = (toolId: AIToolId) => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      setActiveToolId(toolId);
      setPromptInput('');
      setAttachment(null);
      setOutputText('');
      setOutputImageUrl(null);
      setSources([]);
      setErrorMsg(null);
      setIsRunning(false);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setErrorMsg(null);
      try {
        const processed = await processAttachmentFile(file);
        setAttachment(processed);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to process file.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    const buildToolPrompt = (tool: AIToolId): { prompt: string; mode: 'normal' | 'web_research' } => {
      const raw = promptInput.trim();
      switch (tool) {
        case 'writing':
          return {
            prompt: `Act as an expert writer. Tone: ${secondaryOption}. Write/refine cleanly with headings if appropriate:\n\n${raw}`,
            mode: 'normal',
          };
        case 'research':
          return {
            prompt: `Conduct thorough factual research with verified web sources and clear section headings on:\n\n${raw}`,
            mode: 'web_research',
          };
        case 'pdf_analyzer':
          return {
            prompt:
              raw ||
              'Analyze this uploaded PDF document in full: provide an executive summary, key extracted facts/data, and actionable takeaways.',
            mode: 'normal',
          };
        case 'summarizer':
          return {
            prompt: `Provide a crisp, structured summary (${secondaryOption} detail level) with bullet highlights for the attached/provided document:\n\n${raw}`,
            mode: 'normal',
          };
        case 'video_assistant':
          return {
            prompt: `Create a structured AI Video Production Plan: 1) Concept Hook, 2) Scene-by-Scene Storyboard (timestamps, visuals, audio/VO), and 3) Ready-to-use Google Veo / Flow visual prompts for:\n\n${raw}`,
            mode: 'normal',
          };
        case 'youtube_script':
          return {
            prompt: `Write a high-retention YouTube script (Style: ${secondaryOption}). Include: 0:00-0:30 Hook, Structured Chapters, B-Roll/On-screen cues, and Outro CTA for:\n\n${raw}`,
            mode: 'normal',
          };
        case 'thumbnail_assistant':
          return {
            prompt: `For the YouTube video topic "${raw}", provide: 1) 5 high-CTR title options, 2) 3 clickable thumbnail composition & short 2-4 word overlay text ideas.`,
            mode: 'normal',
          };
        case 'content_planner':
          return {
            prompt: `Create a practical 7-day Content Calendar table (Day, Platform, Format, Hook/Title, Call-to-Action) for:\n\n${raw}`,
            mode: 'normal',
          };
        case 'coding_assistant':
          return {
            prompt: `Act as a senior ${codeLang} engineer. Provide clean, production-ready code with clear explanation for:\n\n${raw}`,
            mode: 'normal',
          };
        case 'translation':
          return {
            prompt: `Translate the following naturally into ${targetLang}, preserving tone, idioms, and meaning (if Bhojpuri or Hindi, provide clear Devanagari + easy-to-read transliteration):\n\n${raw}`,
            mode: 'normal',
          };
        case 'study_assistant':
          return {
            prompt: `Study Mode: ${secondaryOption}. Help master this topic clearly with examples/practice questions:\n\n${raw}`,
            mode: 'normal',
          };
        case 'email_assistant':
          return {
            prompt: `Draft a crisp, ready-to-send email (Recipient: ${recipientEmail || 'unspecified'}, Tone: ${secondaryOption}) with Subject line and Body for:\n\n${raw}`,
            mode: 'normal',
          };
        case 'smart_search':
          return {
            prompt: `Answer accurately using live web search grounding with concise key points and verified source links:\n\n${raw}`,
            mode: 'web_research',
          };
        default:
          return { prompt: raw, mode: 'normal' };
      }
    };

    const runStreamedBackend = async (
      finalPrompt: string,
      responseMode: 'normal' | 'web_research'
    ) => {
      const chatSettings = getChatSettings(userId);
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;

      abortRef.current = new AbortController();
      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'user',
              content: finalPrompt,
              attachment: attachment || undefined,
              image: attachment || undefined,
            },
          ],
          preferredModel: chatSettings.preferredModel,
          responseMode,
        }),
        signal: abortRef.current.signal,
      });

      if (!res.ok || !res.body) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error || `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.replace(/^data:\s*/, '');
          if (payload === '[DONE]') break;
          try {
            const parsed = JSON.parse(payload);
            if (parsed.error) throw new Error(parsed.error);
            if (parsed.text) {
              fullText += parsed.text;
              setOutputText(fullText);
            }
            if (Array.isArray(parsed.groundingMetadata?.sources)) {
              setSources(parsed.groundingMetadata.sources);
            }
          } catch (e: any) {
            if (e?.message && !String(e.message).includes('JSON')) throw e;
          }
        }
      }
    };

    const handleRunTool = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeTool) return;

      if (activeTool.id === 'voice_assistant') {
        if (promptInput.trim()) {
          await geminiVoiceEngine.speakText(promptInput.trim());
        } else {
          onOpenVoice();
        }
        return;
      }

      if (!promptInput.trim() && !attachment) {
        setErrorMsg('Enter a prompt or upload a file to run this tool.');
        return;
      }

      setIsRunning(true);
      setErrorMsg(null);
      setOutputText('');
      setOutputImageUrl(null);
      setSources([]);

      try {
        if (activeTool.id === 'image_generator') {
          const fullImgPrompt = `${promptInput.trim()} (${aspectRatio} aspect ratio)`;
          const imgRes = await generateAIImage(fullImgPrompt, userId);
          if (!imgRes.success || !imgRes.imageUrl) {
            throw new Error(imgRes.error || 'Image generation failed.');
          }
          setOutputImageUrl(imgRes.imageUrl);
          setOutputText(
            `Generated image (${imgRes.aspectRatio || aspectRatio}). Remaining today: ${
              imgRes.remainingToday ?? '—'
            }.`
          );
        } else if (activeTool.id === 'thumbnail_assistant') {
          const { prompt } = buildToolPrompt('thumbnail_assistant');
          await Promise.all([
            runStreamedBackend(prompt, 'normal'),
            generateAIImage(
              `Create a high-CTR bold 16:9 YouTube thumbnail concept for: ${promptInput.trim()}`,
              userId
            ).then((r) => {
              if (r.success && r.imageUrl) setOutputImageUrl(r.imageUrl);
            }),
          ]);
        } else {
          const { prompt, mode } = buildToolPrompt(activeTool.id);
          await runStreamedBackend(prompt, mode);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setErrorMsg(err?.message || 'Tool execution failed.');
        }
      } finally {
        setIsRunning(false);
        abortRef.current = null;
      }
    };

    const handleCopyOutput = () => {
      if (!outputText) return;
      void navigator.clipboard.writeText(outputText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };

    return (
      <div className="flex flex-1 flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        {/* Header Bar */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-3.5 sm:px-6 shrink-0">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {activeTool && (
                <button
                  type="button"
                  onClick={() => setActiveToolId(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>All Tools</span>
                </button>
              )}
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight uppercase text-slate-900 dark:text-white">
                {activeTool ? activeTool.name : 'AI Tools'}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenStudyPlanner}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
              >
                Study Planner
              </button>
              <button
                type="button"
                onClick={onOpenMyGoals}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 cursor-pointer"
              >
                Goals
              </button>
            </div>
          </div>
        </div>

        {/* Main Workspace Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 pb-24 md:pb-8">
          {!activeTool ? (
            <div className="mx-auto max-w-6xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {AI_TOOLS_LIST.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectTool(tool.id)}
                    className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left transition hover:border-sky-400 dark:hover:border-sky-600 cursor-pointer"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/80 text-sky-600 dark:text-sky-400 border border-sky-200/70 dark:border-sky-800/70 group-hover:bg-sky-600 group-hover:text-white transition">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {tool.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {tool.shortDesc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mx-auto max-w-4xl space-y-4">
              {/* Honest Backend Capability Notice for Video Tool */}
              {activeTool.id === 'video_assistant' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>
                      Direct server Veo video rendering requires paid Gemini API billing; LUNA Z builds full production scripts & Veo prompts here or launches Flow externally.
                    </span>
                  </div>
                  <a
                    href="https://flow.google/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline shrink-0"
                  >
                    Open Google Flow <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              {/* Tool Execution Card */}
              <form
                onSubmit={(e) => void handleRunTool(e)}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5"
              >
                {/* Contextual Tool Options */}
                <div className="flex flex-wrap items-center gap-2">
                  {(activeTool.id === 'writing' ||
                    activeTool.id === 'summarizer' ||
                    activeTool.id === 'youtube_script' ||
                    activeTool.id === 'study_assistant' ||
                    activeTool.id === 'email_assistant') && (
                    <select
                      value={secondaryOption}
                      onChange={(e) => setSecondaryOption(e.target.value)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
                    >
                      {activeTool.id === 'study_assistant' ? (
                        <>
                          <option value="Step-by-Step Explanation">Step-by-Step Explanation</option>
                          <option value="5 Practice MCQs">5 Practice MCQs</option>
                          <option value="Rapid Revision Notes">Rapid Revision Notes</option>
                        </>
                      ) : activeTool.id === 'youtube_script' ? (
                        <>
                          <option value="Educational Tutorial">Educational Tutorial</option>
                          <option value="YouTube Shorts (<60s)">YouTube Shorts (&lt;60s)</option>
                          <option value="Tech Review / Breakdown">Tech Review</option>
                        </>
                      ) : (
                        <>
                          <option value="Professional">Professional</option>
                          <option value="Concise">Concise</option>
                          <option value="Detailed">Detailed</option>
                          <option value="Friendly">Friendly</option>
                        </>
                      )}
                    </select>
                  )}

                  {activeTool.id === 'translation' && (
                    <select
                      value={targetLang}
                      onChange={(e) => setTargetLang(e.target.value)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="Hindi">To Hindi</option>
                      <option value="English">To English</option>
                      <option value="Bhojpuri">To Bhojpuri</option>
                      <option value="Hinglish">To Hinglish</option>
                      <option value="Spanish">To Spanish</option>
                      <option value="French">To French</option>
                    </select>
                  )}

                  {activeTool.id === 'coding_assistant' && (
                    <select
                      value={codeLang}
                      onChange={(e) => setCodeLang(e.target.value)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="TypeScript">TypeScript</option>
                      <option value="Python">Python</option>
                      <option value="JavaScript">JavaScript</option>
                      <option value="SQL">SQL</option>
                      <option value="C++">C++</option>
                    </select>
                  )}

                  {activeTool.id === 'image_generator' && (
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as any)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="16:9">16:9 Widescreen</option>
                      <option value="1:1">1:1 Square</option>
                      <option value="9:16">9:16 Portrait</option>
                      <option value="4:3">4:3 Standard</option>
                    </select>
                  )}

                  {activeTool.id === 'email_assistant' && (
                    <input
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      placeholder="Recipient email (optional)"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs flex-1 min-w-[200px]"
                    />
                  )}

                  {(activeTool.id === 'pdf_analyzer' || activeTool.id === 'summarizer') && (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.txt,.md,.csv,.docx,.doc,.json"
                        onChange={(e) => void handleFileUpload(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{attachment ? attachment.name : 'Upload PDF / Doc'}</span>
                      </button>
                    </>
                  )}
                </div>

                <textarea
                  rows={4}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder={activeTool.placeholder}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                />

                {errorMsg && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {activeTool.id === 'voice_assistant' && (
                      <button
                        type="button"
                        onClick={onOpenVoice}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        <span>Start Live Voice Chat</span>
                      </button>
                    )}

                    {activeTool.id === 'email_assistant' && outputText && (
                      <button
                        type="button"
                        onClick={() =>
                          onSendToChat(
                            `Send an email to ${recipientEmail || 'recipient'} with content:\n\n${outputText}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/60 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Open Gmail Approval in Chat</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isRunning}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer ml-auto"
                  >
                    {isRunning ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Running...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          {activeTool.id === 'voice_assistant' ? 'Speak Phrase' : 'Run Tool'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Result Output Panel */}
              {(outputText || outputImageUrl) && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Result
                    </span>
                    <div className="flex items-center gap-2">
                      {outputText && (
                        <>
                          <button
                            type="button"
                            onClick={() => void geminiVoiceEngine.speakText(outputText)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-sky-400 cursor-pointer"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Listen</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyOutput}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-sky-400 cursor-pointer"
                          >
                            {copied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copied ? 'Copied' : 'Copy'}</span>
                          </button>
                        </>
                      )}
                      {outputImageUrl && (
                        <a
                          href={outputImageUrl}
                          download={`lunaz-asset-${Date.now()}.png`}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {outputImageUrl && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                      <img
                        src={outputImageUrl}
                        alt="Generated asset"
                        className="max-h-[420px] w-full object-contain bg-slate-950"
                      />
                    </div>
                  )}

                  {outputText && (
                    <div className="prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{outputText}</ReactMarkdown>
                    </div>
                  )}

                  {sources.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <p className="text-[11px] font-bold text-slate-500 mb-1.5">Verified Sources</p>
                      <div className="flex flex-wrap gap-1.5">
                        {sources.map((src, i) => (
                          <a
                            key={i}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            <span className="truncate max-w-[200px]">{src.title || src.domain || src.url}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);
