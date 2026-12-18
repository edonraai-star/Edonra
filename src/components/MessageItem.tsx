import React, { useState, useEffect, useRef } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import { Message, SpreadsheetAnalysisReport } from "../types";
import { LunaZLogo } from "./AidoLogo";
import { geminiVoiceEngine } from "../utils/geminiVoiceEngine";
import {
  Copy,
  Check,
  User,
  RotateCcw,
  AlertCircle,
  Volume2,
  Square,
  FileText,
  FileSpreadsheet,
  Globe,
  ExternalLink,
  Sparkles,
  Download,
  RefreshCw,
  Maximize2,
  X,
  CheckCircle2,
  BarChart3,
  Table2,
  Cpu,
} from "lucide-react";

interface MessageItemProps {
  message: Message;
  onRetry?: () => void;
  onRegenerate?: () => void;
  onGenerateVariation?: (prompt: string) => void;
}

export const MessageItem: React.FC<MessageItemProps> = React.memo(
  ({ message, onRetry, onRegenerate, onGenerateVariation }) => {
    const isUser = message.role === "user";
    const [copied, setCopied] = useState(false);
    const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
    const [isPlayingSpeech, setIsPlayingSpeech] = useState(false);
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);
    const [isPromptCopied, setIsPromptCopied] = useState(false);
    const [activeSpreadsheetTab, setActiveSpreadsheetTab] = useState<"insights" | "stats" | "chart">("insights");

    // Handle Image Download
    const handleDownloadImage = (dataUrl: string, promptText?: string) => {
      try {
        const link = document.createElement("a");
        link.href = dataUrl;
        const cleanPrompt = (promptText || "visual")
          .replace(/[^a-zA-Z0-9]/g, "-")
          .replace(/-+/g, "-")
          .slice(0, 32)
          .toLowerCase();
        link.download = `lunaz-image-${cleanPrompt || "generated"}-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (err) {
        console.error("Failed to download image", err);
      }
    };

    // Handle Cleaned CSV or JSON Report Download
    const handleDownloadSpreadsheetReport = (
      report: SpreadsheetAnalysisReport,
      format: "csv" | "json"
    ) => {
      try {
        const baseName = (report.fileName || "dataset").replace(/\.[^/.]+$/, "");
        let content = "";
        let mime = "text/csv;charset=utf-8;";
        let ext = "csv";

        if (format === "csv") {
          content = report.cleanedCsvContent || "";
        } else {
          mime = "application/json;charset=utf-8;";
          ext = "json";
          content = JSON.stringify(
            {
              fileName: report.fileName,
              totalRows: report.totalRows,
              cleanedRows: report.cleanedRows,
              totalColumns: report.totalColumns,
              missingValuesCount: report.missingValuesCount,
              removedDuplicateRows: report.removedDuplicateRows,
              topInsights: report.topInsights,
              columnStatistics: report.columns,
            },
            null,
            2
          );
        }

        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `lunaz-cleaned-${baseName}.${ext}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error("Failed to download spreadsheet report", err);
      }
    };

    const handleCopyPrompt = async (promptText: string) => {
      try {
        await navigator.clipboard.writeText(promptText);
        setIsPromptCopied(true);
        setTimeout(() => setIsPromptCopied(false), 2000);
      } catch {
        // ignore
      }
    };

    // Stop any active speech on unmount
    useEffect(() => {
      return () => {
        if (isPlayingSpeech) {
          geminiVoiceEngine.stop();
        }
      };
    }, [isPlayingSpeech]);

    const handleCopyMessage = async () => {
      try {
        await navigator.clipboard.writeText(message.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Fallback
      }
    };

    const handleCopyCode = async (code: string, id: string) => {
      try {
        await navigator.clipboard.writeText(code);
        setCopiedCodeId(id);
        setTimeout(() => setCopiedCodeId(null), 2000);
      } catch {
        // Fallback
      }
    };

    const toggleSpeech = async () => {
      if (isPlayingSpeech) {
        geminiVoiceEngine.stop();
        setIsPlayingSpeech(false);
        return;
      }

      setIsPlayingSpeech(true);

      await geminiVoiceEngine.speakText(message.content, {
        onEnd: () => {
          setIsPlayingSpeech(false);
        },
        onError: () => {
          setIsPlayingSpeech(false);
        },
      });
    };

    const formatDisplayError = (errText?: string) => {
      if (!errText) return "LUNA Z is temporarily busy. Please tap Retry in a moment.";
      let msg = errText;
      try {
        if (msg.includes("{") && msg.includes("}")) {
          const match = msg.match(/\{[\s\S]*\}/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            if (parsed?.error?.message) {
              let inner = parsed.error.message;
              try {
                const nested = JSON.parse(inner);
                if (nested?.error?.message) inner = nested.error.message;
              } catch {
                // keep
              }
              if (inner && typeof inner === "string" && !inner.startsWith("{")) {
                msg = inner;
              }
            }
          }
        }
      } catch {
        // ignore
      }
      const lower = msg.toLowerCase();
      if (
        lower.includes("503") ||
        lower.includes("high demand") ||
        lower.includes("unavailable") ||
        lower.includes("overloaded")
      ) {
        return "LUNA Z is currently experiencing high demand. Please tap Retry in a moment.";
      }
      if (
        lower.includes("429") ||
        lower.includes("rate limit") ||
        lower.includes("quota")
      ) {
        return "Rate limit reached. Please wait a few seconds and tap Retry.";
      }
      if (msg.includes("{\n") || msg.startsWith("{") || msg.includes("ApiError")) {
        return "LUNA Z is currently experiencing high demand. Please tap Retry in a moment.";
      }
      return msg;
    };

    const formatTime = (ts: number) => {
      return new Intl.DateTimeFormat("default", {
        hour: "numeric",
        minute: "numeric",
      }).format(new Date(ts));
    };

    const spreadsheetReport =
      message.spreadsheetAnalysis || message.attachment?.spreadsheetAnalysis;

    return (
      <div
        id={`message-${message.id}`}
        className={`group flex w-full gap-2 sm:gap-3 py-2 sm:py-3 transition-colors ${
          isUser ? "justify-end" : "justify-start"
        }`}
      >
        {/* Assistant Avatar */}
        {!isUser && (
          <LunaZLogo size="sm" variant="glass-dark" withGlow={false} className="mt-0.5 shrink-0" />
        )}

        {/* Message Content Container */}
        <div
          className={`flex max-w-[92%] sm:max-w-[85%] flex-col ${
            isUser ? "items-end" : "items-start"
          }`}
        >
          {/* Bubble */}
          <div
            className={`relative rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm leading-relaxed transition-all shadow-2xs ${
              isUser
                ? "rounded-tr-xs bg-sky-600 text-white shadow-sky-500/10"
                : message.status === "error"
                ? "rounded-tl-xs border border-rose-200 dark:border-rose-900 bg-rose-50/80 dark:bg-rose-950/50 text-slate-800 dark:text-rose-100"
                : "rounded-tl-xs border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
            }`}
          >
            {isUser ? (
              <div className="space-y-2">
                {(() => {
                  const att = message.attachment || message.file || message.image;
                  if (!att) return null;

                  const lowerName = (att.name || "").toLowerCase();
                  const isSpreadsheet =
                    att.type === "spreadsheet" ||
                    lowerName.endsWith(".csv") ||
                    lowerName.endsWith(".tsv") ||
                    lowerName.endsWith(".xlsx") ||
                    lowerName.endsWith(".xls");

                  const isDoc =
                    att.type === "pdf" ||
                    att.type === "document" ||
                    att.mimeType === "application/pdf" ||
                    lowerName.endsWith(".pdf") ||
                    lowerName.endsWith(".docx") ||
                    lowerName.endsWith(".doc") ||
                    lowerName.endsWith(".txt") ||
                    lowerName.endsWith(".md") ||
                    lowerName.endsWith(".json");

                  if (isSpreadsheet) {
                    return (
                      <div className="flex items-center gap-2.5 rounded-xl border border-white/25 bg-white/10 p-2.5 backdrop-blur-xs text-white">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-white shadow-xs">
                          <FileSpreadsheet className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold leading-tight">{att.name}</p>
                          <p className="text-[10px] text-indigo-100">
                            {att.formattedSize ? `${att.formattedSize} • Spreadsheet Dataset` : "Spreadsheet Dataset"}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  if (isDoc) {
                    const badgeLabel =
                      lowerName.endsWith(".docx") || lowerName.endsWith(".doc")
                        ? "Word Document"
                        : lowerName.endsWith(".txt") || lowerName.endsWith(".md")
                        ? "Text Document"
                        : "PDF Document";
                    return (
                      <div className="flex items-center gap-2.5 rounded-xl border border-white/25 bg-white/10 p-2.5 backdrop-blur-xs text-white">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500 text-white shadow-xs">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold leading-tight">{att.name}</p>
                          <p className="text-[10px] text-indigo-100">
                            {att.formattedSize ? `${att.formattedSize} • ${badgeLabel}` : badgeLabel}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="overflow-hidden rounded-xl bg-black/10 border border-white/20">
                      <img
                        src={att.data}
                        alt={att.name || "User attached image"}
                        className="max-h-64 sm:max-h-80 w-auto max-w-full rounded-xl object-contain"
                        loading="lazy"
                      />
                    </div>
                  );
                })()}
                {message.content ? (
                  <div className="whitespace-pre-wrap break-words text-[13.5px] sm:text-sm leading-relaxed">{message.content}</div>
                ) : null}
              </div>
            ) : message.status === "error" ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-rose-700 font-medium text-xs sm:text-sm">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>Response could not be generated</span>
                </div>
                <p className="text-xs text-rose-600">
                  {formatDisplayError(message.error)}
                </p>
                {onRetry && (
                  <button
                    onClick={onRetry}
                    className="mt-1 inline-flex items-center gap-1.5 self-start rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-rose-700 active:scale-95 touch-manipulation shadow-xs cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            ) : message.isImageGeneration && message.status === "streaming" ? (
              <div className="flex flex-col gap-3 py-1">
                <div className="flex items-center gap-2 text-indigo-700 font-semibold text-xs sm:text-sm">
                  <Sparkles className="h-4 w-4 animate-spin text-indigo-600" />
                  <span>Creating image with Nano Banana 2...</span>
                </div>
                <div className="relative w-full aspect-video sm:aspect-4/3 max-w-md rounded-2xl overflow-hidden bg-gradient-to-br from-indigo-50/90 via-slate-50 to-purple-50/80 border border-indigo-200/90 flex flex-col items-center justify-center p-6 text-center shadow-xs">
                  <div className="h-12 w-12 rounded-2xl bg-white shadow-md flex items-center justify-center text-indigo-600 mb-3 animate-bounce">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <p className="text-xs font-bold text-slate-800">Generating Visual Artwork</p>
                  <p className="mt-1 text-[11px] text-slate-500 max-w-xs line-clamp-2 italic">
                    "{message.content || "Generating requested image"}"
                  </p>
                  <div className="mt-4 flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 animate-pulse"></span>
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 animate-pulse delay-100"></span>
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 animate-pulse delay-200"></span>
                  </div>
                </div>
              </div>
            ) : message.generatedImage ? (
              <div className="flex flex-col gap-3 w-full">
                {/* Visual Image Preview with Click-to-Enlarge */}
                <div className="group/img relative overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-950 shadow-xs">
                  <img
                    src={message.generatedImage.url}
                    alt={message.generatedImage.prompt || "AI Generated Visual"}
                    className="max-h-[440px] w-auto max-w-full rounded-2xl object-contain mx-auto transition-transform duration-300 group-hover/img:scale-[1.01] cursor-pointer"
                    onClick={() => setIsLightboxOpen(true)}
                    loading="lazy"
                  />
                  <button
                    type="button"
                    onClick={() => setIsLightboxOpen(true)}
                    className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-xl bg-black/60 text-white backdrop-blur-xs opacity-0 group-hover/img:opacity-100 transition shadow-xs hover:bg-black/80 cursor-pointer"
                    title="View Fullscreen"
                    aria-label="View fullscreen image"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Quota & Interactive Control Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                    <span>
                      Images remaining today: {message.remainingDailyImages !== undefined ? `${message.remainingDailyImages}/10` : "Available"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadImage(message.generatedImage!.url, message.generatedImage!.prompt)}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition active:scale-95 touch-manipulation cursor-pointer"
                      title="Download image (.png)"
                    >
                      <Download className="h-3.5 w-3.5 text-slate-600" />
                      <span>Download</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyPrompt(message.generatedImage!.prompt)}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 transition active:scale-95 touch-manipulation cursor-pointer"
                      title="Copy original prompt"
                    >
                      {isPromptCopied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span className="text-[11px] text-emerald-600 font-medium">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span className="text-[11px]">Prompt</span>
                        </>
                      )}
                    </button>

                    {onGenerateVariation && (
                      <button
                        type="button"
                        onClick={() => onGenerateVariation(message.generatedImage!.prompt)}
                        className="flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition active:scale-95 touch-manipulation cursor-pointer"
                        title="Generate another variation"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Generate Again</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Lightbox Fullscreen Modal */}
                {isLightboxOpen && (
                  <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-fadeIn"
                    onClick={() => setIsLightboxOpen(false)}
                  >
                    <div
                      className="relative max-w-5xl max-h-[92vh] flex flex-col items-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setIsLightboxOpen(false)}
                        className="absolute -top-10 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/40 transition cursor-pointer"
                        title="Close preview"
                      >
                        <X className="h-5 w-5" />
                      </button>
                      <img
                        src={message.generatedImage.url}
                        alt={message.generatedImage.prompt}
                        className="max-h-[80vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
                      />
                      <div className="mt-3 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleDownloadImage(message.generatedImage!.url, message.generatedImage!.prompt)}
                          className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-md hover:bg-slate-100 transition cursor-pointer"
                        >
                          <Download className="h-4 w-4" />
                          <span>Download High Resolution Image</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="lunaz-markdown w-full break-words">
                {/* Multi-Step Agent Execution Bar */}
                {message.agentSteps && message.agentSteps.length > 0 && (
                  <div className="mb-3 rounded-xl border border-sky-100 dark:border-sky-900 bg-sky-50/50 dark:bg-sky-950/40 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 font-semibold text-sky-900 dark:text-sky-200">
                        <Cpu className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                        <span>LUNA Z Agent Workflow</span>
                      </div>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.5 rounded-md">
                        {message.status === "streaming" ? "Running..." : "Verified"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {message.agentSteps.map((step) => (
                        <div
                          key={step.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-indigo-100 px-2 py-1 text-[11px] text-slate-700 shadow-2xs"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                          <span className="font-medium">{step.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interactive Spreadsheet & Data Analysis Dashboard */}
                {spreadsheetReport && (
                  <div className="mb-3.5 rounded-xl border border-emerald-200/90 bg-slate-50/70 p-3 shadow-2xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-2xs">
                          <FileSpreadsheet className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="truncate text-xs font-bold text-slate-900">
                            {spreadsheetReport.fileName} — Data Intelligence Report
                          </h4>
                          <p className="text-[10px] text-slate-500">
                            Automated Cleaning, Missing-Value Imputation & Statistical Summary
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {spreadsheetReport.cleanedCsvContent && (
                          <button
                            type="button"
                            onClick={() => handleDownloadSpreadsheetReport(spreadsheetReport, "csv")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 transition shadow-2xs cursor-pointer"
                            title="Download cleaned & imputed CSV dataset"
                          >
                            <Download className="h-3 w-3" />
                            <span>Cleaned CSV</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownloadSpreadsheetReport(spreadsheetReport, "json")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                          title="Download full JSON statistical report"
                        >
                          <Download className="h-3 w-3" />
                          <span>JSON Report</span>
                        </button>
                      </div>
                    </div>

                    {/* KPI Metrics Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-left">
                      <div className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 p-2">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                          Cleaned Rows
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {spreadsheetReport.cleanedRows.toLocaleString()}
                        </span>
                      </div>
                      <div className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 p-2">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                          Columns
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {spreadsheetReport.totalColumns}
                        </span>
                      </div>
                      <div className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 p-2">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                          Missing Imputed
                        </span>
                        <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {spreadsheetReport.missingValuesCount}
                        </span>
                      </div>
                      <div className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 p-2">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                          Duplicates Removed
                        </span>
                        <span className="text-sm font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                          {spreadsheetReport.removedDuplicateRows}
                        </span>
                      </div>
                    </div>

                    {/* Sub-navigation Tabs */}
                    <div className="flex items-center gap-1 border-b border-slate-200/80 dark:border-slate-700 pb-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveSpreadsheetTab("insights")}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          activeSpreadsheetTab === "insights"
                            ? "bg-emerald-600 text-white"
                            : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700"
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>Top 5 Insights</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSpreadsheetTab("chart")}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          activeSpreadsheetTab === "chart"
                            ? "bg-emerald-600 text-white"
                            : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700"
                        }`}
                      >
                        <BarChart3 className="h-3 w-3" />
                        <span>Visual Chart</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSpreadsheetTab("stats")}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          activeSpreadsheetTab === "stats"
                            ? "bg-emerald-600 text-white"
                            : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700"
                        }`}
                      >
                        <Table2 className="h-3 w-3" />
                        <span>Column Statistics</span>
                      </button>
                    </div>

                    {/* Tab Content */}
                    {activeSpreadsheetTab === "insights" && (
                      <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 pl-1">
                        {spreadsheetReport.topInsights.map((insight, idx) => (
                          <li key={idx} className="flex items-start gap-2 leading-relaxed">
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{insight}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {activeSpreadsheetTab === "chart" && (
                      <div className="space-y-2 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
                        <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                          {spreadsheetReport.chartTitle || "Dataset Distribution"}
                        </div>
                        {spreadsheetReport.chartData && spreadsheetReport.chartData.length > 0 ? (
                          <div className="space-y-2">
                            {(() => {
                              const maxVal = Math.max(
                                ...spreadsheetReport.chartData.map((d) => Math.abs(d.value)),
                                1
                              );
                              return spreadsheetReport.chartData.map((pt, idx) => {
                                const widthPct = Math.max(
                                  6,
                                  Math.min(100, Math.round((Math.abs(pt.value) / maxVal) * 100))
                                );
                                return (
                                  <div key={idx} className="space-y-0.5">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="truncate font-medium text-slate-700 dark:text-slate-300 max-w-[70%]">
                                        {pt.label}
                                      </span>
                                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                                        {pt.value.toLocaleString()}
                                      </span>
                                    </div>
                                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 transition-all duration-500"
                                        style={{ width: `${widthPct}%` }}
                                      />
                                    </div>
                                  </div>
                                );
                              });
                            })()}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">No chartable numeric series found.</p>
                        )}
                      </div>
                    )}

                    {activeSpreadsheetTab === "stats" && (
                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                        <table className="w-full text-left text-[11px] border-collapse">
                          <thead className="bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700">
                            <tr>
                              <th className="px-2.5 py-1.5 font-bold">Column</th>
                              <th className="px-2.5 py-1.5 font-bold">Type</th>
                              <th className="px-2.5 py-1.5 font-bold">Mean</th>
                              <th className="px-2.5 py-1.5 font-bold">Median</th>
                              <th className="px-2.5 py-1.5 font-bold">Min / Max</th>
                              <th className="px-2.5 py-1.5 font-bold">Missing</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                            {spreadsheetReport.columns.map((col, idx) => (
                              <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                                <td className="px-2.5 py-1.5 font-semibold text-slate-900 dark:text-slate-100">{col.column}</td>
                                <td className="px-2.5 py-1.5 capitalize text-slate-600 dark:text-slate-300">{col.type}</td>
                                <td className="px-2.5 py-1.5 font-mono tabular-nums dark:text-slate-300">
                                  {col.mean !== undefined ? col.mean : "—"}
                                </td>
                                <td className="px-2.5 py-1.5 font-mono tabular-nums dark:text-slate-300">
                                  {col.median !== undefined ? col.median : "—"}
                                </td>
                                <td className="px-2.5 py-1.5 font-mono tabular-nums dark:text-slate-300">
                                  {col.min !== undefined && col.max !== undefined
                                    ? `${col.min} / ${col.max}`
                                    : col.topValues?.[0]?.value || "—"}
                                </td>
                                <td className="px-2.5 py-1.5 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  {col.missingCount}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {message.content ? (
                  <Markdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeRaw, [rehypeKatex, { strict: false, trust: true }]]}
                    components={{
                      h1({ children, ...props }) {
                        return (
                          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-4 mb-2 pb-1 border-b border-slate-100 dark:border-slate-800 tracking-tight flex items-center gap-1.5 flex-wrap" {...props}>
                            {children}
                          </h1>
                        );
                      },
                      h2({ children, ...props }) {
                        return (
                          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mt-3.5 mb-1.5 tracking-tight flex items-center gap-1.5 flex-wrap" {...props}>
                            {children}
                          </h2>
                        );
                      },
                      h3({ children, ...props }) {
                        return (
                          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 mt-3 mb-1 tracking-tight flex items-center gap-1.5 flex-wrap" {...props}>
                            {children}
                          </h3>
                        );
                      },
                      h4({ children, ...props }) {
                        return (
                          <h4 className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 mt-2.5 mb-1 tracking-tight" {...props}>
                            {children}
                          </h4>
                        );
                      },
                      p({ children, ...props }) {
                        return (
                          <p className="my-2 text-[13.5px] sm:text-[14.5px] leading-[1.68] text-slate-800 dark:text-slate-200" {...props}>
                            {children}
                          </p>
                        );
                      },
                      strong({ children, ...props }) {
                        return (
                          <strong className="font-bold text-slate-950 dark:text-white" {...props}>
                            {children}
                          </strong>
                        );
                      },
                      em({ children, ...props }) {
                        return (
                          <em className="italic text-slate-800 dark:text-slate-200" {...props}>
                            {children}
                          </em>
                        );
                      },
                      ul({ children, ...props }) {
                        return (
                          <ul className="my-2 pl-4 sm:pl-5 space-y-1 list-disc text-[13.5px] sm:text-[14.5px] text-slate-800 dark:text-slate-200 marker:text-sky-500" {...props}>
                            {children}
                          </ul>
                        );
                      },
                      ol({ children, ...props }) {
                        return (
                          <ol className="my-2 pl-4 sm:pl-5 space-y-1 list-decimal text-[13.5px] sm:text-[14.5px] text-slate-800 dark:text-slate-200 marker:font-semibold marker:text-sky-500" {...props}>
                            {children}
                          </ol>
                        );
                      },
                      li({ children, ...props }) {
                        return (
                          <li className="leading-[1.62] pl-0.5 my-0.5" {...props}>
                            {children}
                          </li>
                        );
                      },
                      blockquote({ children, ...props }) {
                        const rawText = typeof children === "string" ? children : "";
                        const isWarning = rawText.includes("⚠️") || rawText.includes("[!WARNING]") || rawText.includes("[!CAUTION]");
                        const isTip = rawText.includes("💡") || rawText.includes("[!TIP]") || rawText.includes("[!NOTE]");
                        const isLove = rawText.includes("❤️") || rawText.includes("💕");
                        const isSuccess = rawText.includes("✅") || rawText.includes("🎯");

                        let borderClass = "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-950 dark:text-indigo-200";
                        if (isWarning) {
                          borderClass = "border-amber-500 bg-amber-50/60 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200";
                        } else if (isTip) {
                          borderClass = "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200";
                        } else if (isLove) {
                          borderClass = "border-rose-400 bg-rose-50/50 dark:bg-rose-950/30 text-rose-950 dark:text-rose-200";
                        } else if (isSuccess) {
                          borderClass = "border-teal-500 bg-teal-50/60 dark:bg-teal-950/30 text-teal-950 dark:text-teal-200";
                        }

                        return (
                          <blockquote
                            className={`my-3 rounded-xl border-l-[3.5px] p-3 text-[13px] sm:text-[14px] leading-relaxed shadow-2xs ${borderClass}`}
                            {...props}
                          >
                            {children}
                          </blockquote>
                        );
                      },
                      sub({ children, ...props }) {
                        return (
                          <sub className="text-[75%] leading-none align-sub font-mono font-medium" {...props}>
                            {children}
                          </sub>
                        );
                      },
                      sup({ children, ...props }) {
                        return (
                          <sup className="text-[75%] leading-none align-super font-mono font-medium" {...props}>
                            {children}
                          </sup>
                        );
                      },
                      table({ children, ...props }) {
                        return (
                          <div className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs overscroll-x-contain">
                            <table className="w-full min-w-full text-left text-xs sm:text-sm border-collapse" {...props}>
                              {children}
                            </table>
                          </div>
                        );
                      },
                      thead({ children, ...props }) {
                        return (
                          <thead className="bg-slate-100/90 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700 font-semibold" {...props}>
                            {children}
                          </thead>
                        );
                      },
                      tbody({ children, ...props }) {
                        return (
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900/60" {...props}>
                            {children}
                          </tbody>
                        );
                      },
                      tr({ children, ...props }) {
                        return (
                          <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors" {...props}>
                            {children}
                          </tr>
                        );
                      },
                      th({ children, ...props }) {
                        return (
                          <th className="px-3 py-2 text-xs font-bold text-slate-900 dark:text-slate-100 tracking-tight" {...props}>
                            {children}
                          </th>
                        );
                      },
                      td({ children, ...props }) {
                        return (
                          <td className="px-3 py-2 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-normal" {...props}>
                            {children}
                          </td>
                        );
                      },
                      a({ href, children, ...props }) {
                        return (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-sky-600 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 font-medium underline underline-offset-3 hover:underline-offset-4 transition"
                            {...props}
                          >
                            <span>{children}</span>
                            <ExternalLink className="h-3 w-3 inline-block shrink-0 opacity-70" />
                          </a>
                        );
                      },
                      hr({ ...props }) {
                        return <hr className="my-3.5 border-t border-slate-200/80 dark:border-slate-800" {...props} />;
                      },
                      code({ className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || "");
                        const codeContent = String(children).replace(/\n$/, "");
                        const isMultiLine = codeContent.includes("\n") || Boolean(match);

                        if (isMultiLine) {
                          const codeId = `${message.id}-${Math.random()}`;
                          return (
                            <div className="my-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-xs">
                              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-400">
                                <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-slate-300">
                                  {match ? match[1] : "code"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyCode(codeContent, codeId)}
                                  className="flex items-center gap-1 rounded-lg px-2 py-0.5 text-slate-300 hover:text-white hover:bg-slate-800 transition touch-manipulation active:scale-95 cursor-pointer"
                                  title="Copy code"
                                >
                                  {copiedCodeId === codeId ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-400" />
                                      <span className="text-emerald-400 text-[11px] font-medium">Copied!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      <span className="text-[11px]">Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <pre className="overflow-x-auto p-3 text-[12.5px] sm:text-xs font-mono leading-relaxed overscroll-x-contain text-slate-200">
                                <code>{children}</code>
                              </pre>
                            </div>
                          );
                        }
                        return (
                          <code
                            className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[12px] sm:text-[12.5px] font-semibold text-sky-700 dark:text-sky-300 border border-slate-200/80 dark:border-slate-700"
                            {...props}
                          >
                            {children}
                          </code>
                        );
                      },
                    }}
                  >
                    {message.content}
                  </Markdown>
                ) : message.status === "streaming" ? (
                  <div className="flex items-center gap-2 py-1 text-slate-500 dark:text-slate-400">
                    <span className="h-2 w-2 rounded-full bg-sky-500"></span>
                    <span className="text-xs font-medium">LUNA Z is thinking...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 py-1 text-slate-500 dark:text-slate-400 text-xs italic">
                    <span>No response content available.</span>
                  </div>
                )}

                {/* Streaming Cursor */}
                {message.status === "streaming" && message.content && (
                  <span className="inline-block h-4 w-1.5 ml-1 animate-pulse bg-sky-500 align-middle"></span>
                )}

                {/* Web Grounding Sources Panel */}
                {message.sources && message.sources.length > 0 && (
                  <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800 dark:text-sky-300">
                        <Globe className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                        <span>Verified Web Sources ({message.sources.length})</span>
                      </div>
                      <span className="rounded-md bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300 border border-sky-200/60 dark:border-sky-800/60">
                        Live Grounding
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {message.sources.map((source, idx) => (
                        <a
                          key={idx}
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center gap-2 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60 p-2 text-left transition hover:border-sky-300 dark:hover:border-sky-700 hover:bg-sky-50/60 dark:hover:bg-sky-950/40 hover:shadow-2xs active:scale-98 touch-manipulation min-w-0"
                          title={source.title}
                        >
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 shadow-2xs group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:border-sky-200 dark:group-hover:border-sky-800 border border-slate-200/60 dark:border-slate-700">
                            <ExternalLink className="h-3 w-3" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-200 group-hover:text-sky-900 dark:group-hover:text-sky-200 leading-tight">
                              {source.title || source.domain || "Web Link"}
                            </p>
                            {source.domain && (
                              <p className="truncate text-[10px] text-slate-500 dark:text-slate-400 group-hover:text-sky-700 dark:group-hover:text-sky-300">
                                {source.domain}
                              </p>
                            )}
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer info & actions */}
          <div
            className={`mt-1 flex flex-wrap items-center gap-2 px-1 text-[11px] text-slate-400 select-none ${
              isUser ? "flex-row-reverse" : "flex-row"
            }`}
          >
            <span>{formatTime(message.timestamp)}</span>

            {!isUser && message.content && message.status !== "error" && (
              <>
                {/* Copy Button */}
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 touch-manipulation cursor-pointer"
                  title="Copy response"
                  aria-label="Copy response text"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                {/* Regenerate Button */}
                {onRegenerate && message.status === "complete" && (
                  <button
                    type="button"
                    onClick={onRegenerate}
                    className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 touch-manipulation cursor-pointer"
                    title="Regenerate response"
                    aria-label="Regenerate response"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Regenerate</span>
                  </button>
                )}

                {/* Speaker / Read Aloud Voice Output Button */}
                <button
                  type="button"
                  onClick={toggleSpeech}
                  className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 transition active:scale-95 touch-manipulation cursor-pointer ${
                    isPlayingSpeech
                      ? "font-semibold text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60"
                      : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                  title={isPlayingSpeech ? "Stop reading aloud" : "Read response aloud (Voice output)"}
                  aria-label={isPlayingSpeech ? "Stop voice output" : "Read response aloud"}
                >
                  {isPlayingSpeech ? (
                    <>
                      <Square className="h-3 w-3 fill-sky-600 dark:fill-sky-400 text-sky-600 dark:text-sky-400 animate-pulse" />
                      <span className="text-sky-600 dark:text-sky-400">Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Listen</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>

        {/* User Avatar */}
        {isUser && (
          <div className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-xs mt-0.5">
            <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </div>
        )}
      </div>
    );
  },
  (prev, next) => {
    return (
      prev.message.id === next.message.id &&
      prev.message.content === next.message.content &&
      prev.message.status === next.message.status &&
      prev.message.error === next.message.error &&
      prev.message.isWebSearchEnabled === next.message.isWebSearchEnabled &&
      prev.message.isImageGeneration === next.message.isImageGeneration &&
      prev.message.generatedImage?.url === next.message.generatedImage?.url &&
      prev.message.remainingDailyImages === next.message.remainingDailyImages &&
      prev.message.sources?.length === next.message.sources?.length &&
      prev.message.agentSteps?.length === next.message.agentSteps?.length &&
      prev.message.spreadsheetAnalysis?.fileName === next.message.spreadsheetAnalysis?.fileName &&
      prev.onGenerateVariation === next.onGenerateVariation &&
      prev.onRegenerate === next.onRegenerate &&
      prev.onRetry === next.onRetry
    );
  }
);
