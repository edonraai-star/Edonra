import React, {
  useRef,
  useEffect,
  useState,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from "react";
import {
  Send,
  Square,
  Plus,
  Image as ImageIcon,
  FileText,
  Table,
  Globe,
  Cpu,
  MessageSquare,
  X,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { EdonraVoiceMicIcon } from "./EdonraVoiceMicIcon";
import { AIResponseMode, MessageAttachment } from "../types";
import {
  processAttachmentFile,
  SUPPORTED_FILE_TYPES_SUMMARY,
} from "../utils/fileUtils";

export interface ChatInputHandle {
  setValue: (value: string) => void;
  focus: () => void;
  clear: () => void;
  openImagePicker: () => void;
  startVoice: () => void;
}

interface ChatInputProps {
  onSend: (
    text: string,
    attachment?: MessageAttachment,
    responseMode?: AIResponseMode
  ) => void;
  onStop?: () => void;
  isLoading: boolean;
  disabled?: boolean;
  onOpenVoice?: () => void;
  responseMode?: AIResponseMode;
  onChangeResponseMode?: (mode: AIResponseMode) => void;
}

export const ChatInput = React.memo(
  forwardRef<ChatInputHandle, ChatInputProps>(
    (
      {
        onSend,
        onStop,
        isLoading,
        disabled = false,
        onOpenVoice,
        responseMode = "normal",
        onChangeResponseMode,
      },
      ref
    ) => {
      const textareaRef = useRef<HTMLTextAreaElement>(null);
      const photoInputRef = useRef<HTMLInputElement>(null);
      const docInputRef = useRef<HTMLInputElement>(null);
      const sheetInputRef = useRef<HTMLInputElement>(null);
      const menuRef = useRef<HTMLDivElement>(null);

      const [input, setInput] = useState("");
      const [selectedAttachment, setSelectedAttachment] =
        useState<MessageAttachment | null>(null);
      const [isProcessingFile, setIsProcessingFile] = useState(false);
      const [isMenuOpen, setIsMenuOpen] = useState(false);
      const [errorMessage, setErrorMessage] = useState<string | null>(null);

      // Close attachment menu on outside click
      useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
          if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
            setIsMenuOpen(false);
          }
        };

        if (isMenuOpen) {
          document.addEventListener("mousedown", handleClickOutside);
          document.addEventListener("touchstart", handleClickOutside);
        }

        return () => {
          document.removeEventListener("mousedown", handleClickOutside);
          document.removeEventListener("touchstart", handleClickOutside);
        };
      }, [isMenuOpen]);

      const adjustHeight = useCallback(() => {
        const el = textareaRef.current;
        if (!el) return;
        requestAnimationFrame(() => {
          el.style.height = "auto";
          const newHeight = Math.min(el.scrollHeight, 140);
          el.style.height = `${Math.max(40, newHeight)}px`;
        });
      }, []);

      const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInput(e.target.value);
        adjustHeight();
      };

      const handleFileSelected = async (file: File | undefined) => {
        if (!file) return;
        setIsProcessingFile(true);
        setErrorMessage(null);

        try {
          const attachment = await processAttachmentFile(file);
          setSelectedAttachment(attachment);
        } catch (err: any) {
          console.error("File processing failed:", err);
          setErrorMessage(err.message || "Failed to process selected file.");
          setTimeout(() => setErrorMessage(null), 4000);
        } finally {
          setIsProcessingFile(false);
          if (photoInputRef.current) photoInputRef.current.value = "";
          if (docInputRef.current) docInputRef.current.value = "";
          if (sheetInputRef.current) sheetInputRef.current.value = "";
          setIsMenuOpen(false);
        }
      };

      const handleClearAttachment = () => {
        setSelectedAttachment(null);
      };

      const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = input.trim();
        if ((!trimmed && !selectedAttachment) || isLoading || disabled) return;

        onSend(trimmed, selectedAttachment || undefined, responseMode);
        setInput("");
        setSelectedAttachment(null);
        if (textareaRef.current) {
          textareaRef.current.style.height = "auto";
          textareaRef.current.focus();
        }
      };

      const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          handleFormSubmit(e);
        }
      };

      const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        if (disabled || isLoading) return;
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          await handleFileSelected(e.dataTransfer.files[0]);
        }
      };

      const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
      };

      useImperativeHandle(ref, () => ({
        setValue: (val: string) => {
          setInput(val);
          setTimeout(adjustHeight, 10);
        },
        focus: () => textareaRef.current?.focus(),
        clear: () => {
          setInput("");
          setSelectedAttachment(null);
          if (textareaRef.current) textareaRef.current.style.height = "auto";
        },
        openImagePicker: () => {
          photoInputRef.current?.click();
        },
        startVoice: () => {
          onOpenVoice?.();
        },
      }));

      const canSend =
        (input.trim().length > 0 || !!selectedAttachment) &&
        !isLoading &&
        !disabled;

      return (
        <div
          id="chat-input-container"
          className="relative w-full border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md px-3 py-2 sm:px-4 sm:py-2.5 z-20"
          onDrop={handleDrop}
          onDragOver={handleDragOver}
        >
          <div className="mx-auto max-w-3xl">
            {/* Error banner */}
            {errorMessage && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 animate-fadeIn">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                  <span className="leading-snug">{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="rounded-lg p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
                  aria-label="Dismiss error"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Selected File / Image / Spreadsheet Attachment Preview */}
            {selectedAttachment && (
              <div className="mb-2 flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-1.5 text-xs text-indigo-900 animate-fadeIn">
                <div className="flex items-center gap-2.5 min-w-0">
                  {selectedAttachment.type === "image" ? (
                    <img
                      src={selectedAttachment.data}
                      alt="Selected upload"
                      className="h-8 w-8 rounded-lg object-cover border border-indigo-200"
                    />
                  ) : selectedAttachment.type === "spreadsheet" ? (
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 border border-emerald-200">
                      <Table className="h-4 w-4" />
                    </div>
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-200/80 text-indigo-700">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="font-semibold truncate">
                        {selectedAttachment.name}
                      </p>
                      {selectedAttachment.spreadsheetAnalysis && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          Cleaned ({selectedAttachment.spreadsheetAnalysis.cleanedRows} rows)
                        </span>
                      )}
                    </div>
                    {selectedAttachment.formattedSize && (
                      <p className="text-[10px] text-indigo-500">
                        {selectedAttachment.formattedSize} •{" "}
                        {selectedAttachment.type === "spreadsheet"
                          ? "Spreadsheet Data Analysis Ready"
                          : selectedAttachment.type.toUpperCase()}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearAttachment}
                  className="rounded-lg p-1 text-indigo-400 hover:bg-indigo-200 hover:text-indigo-700 cursor-pointer"
                  title="Remove attachment"
                  aria-label="Remove attachment"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Response Mode Selector Bar (Normal Chat / Web Research / Agent Task) */}
            {onChangeResponseMode && (
              <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {[
                    {
                      id: "normal" as AIResponseMode,
                      label: "Normal Chat",
                      icon: MessageSquare,
                      activeClass:
                        "bg-slate-800 text-white border-slate-800 shadow-2xs",
                    },
                    {
                      id: "web_research" as AIResponseMode,
                      label: "Web Research",
                      icon: Globe,
                      activeClass:
                        "bg-sky-600 text-white border-sky-600 shadow-2xs",
                    },
                    {
                      id: "agent_task" as AIResponseMode,
                      label: "Deep Agent",
                      icon: Cpu,
                      activeClass:
                        "bg-indigo-600 text-white border-indigo-600 shadow-2xs",
                    },
                  ].map((mode) => {
                    const Icon = mode.icon;
                    const isActive = responseMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onChangeResponseMode(mode.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                          isActive
                            ? mode.activeClass
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="hidden sm:inline text-[10px] text-slate-400 truncate">
                  PDF • DOCX • CSV/Excel • Images (Max 20 MB)
                </span>
              </div>
            )}

            {/* Hidden native file inputs */}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md,.json"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <input
              ref={sheetInputRef}
              type="file"
              accept=".csv,.tsv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />

            {/* Main Interactive Input Bar */}
            <div className="relative flex items-end gap-1.5 rounded-3xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xs transition-all focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-500/20 hover:border-slate-400 dark:hover:border-slate-600">
              {/* 1. [ + ] Attachment Menu */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  id="btn-attachment-menu"
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  disabled={disabled || isLoading || isProcessingFile}
                  className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-2xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition active:scale-95 disabled:opacity-40 cursor-pointer"
                  title="Attach image, document, PDF, or spreadsheet"
                  aria-label="Attach file"
                >
                  <Plus
                    className={`h-5 w-5 transition-transform duration-200 ${
                      isMenuOpen ? "rotate-45" : ""
                    }`}
                  />
                </button>

                {/* Attachment Dropdown popup */}
                {isMenuOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl animate-scaleUp z-50">
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        photoInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <ImageIcon className="h-4 w-4 text-indigo-600 shrink-0" />
                      <div className="text-left">
                        <div className="font-semibold text-slate-800">Upload Image</div>
                        <div className="text-[10px] text-slate-400">PNG, JPG, WEBP, Diagram</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        docInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div className="text-left">
                        <div className="font-semibold text-slate-800">Upload Document / PDF</div>
                        <div className="text-[10px] text-slate-400">PDF, DOCX, TXT, Markdown</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        sheetInputRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                      <Table className="h-4 w-4 text-amber-600 shrink-0" />
                      <div className="text-left">
                        <div className="font-semibold text-slate-800">Upload Spreadsheet / CSV</div>
                        <div className="text-[10px] text-slate-400">CSV, TSV, Excel (Auto Stats & Charts)</div>
                      </div>
                    </button>
                    <div className="mt-1 border-t border-slate-100 px-2.5 py-1.5 text-[10px] text-slate-400 leading-tight">
                      {SUPPORTED_FILE_TYPES_SUMMARY}
                    </div>
                  </div>
                )}
              </div>

              {/* Text Input Form */}
              <form
                onSubmit={handleFormSubmit}
                className="flex flex-1 items-end gap-1.5 min-w-0"
              >
                <textarea
                  ref={textareaRef}
                  id="chat-textarea"
                  value={input}
                  onChange={handleChange}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    selectedAttachment
                      ? `Ask about ${selectedAttachment.name}...`
                      : responseMode === "web_research"
                      ? "Search the live web with verified citations..."
                      : responseMode === "agent_task"
                      ? "Describe a complex coding, research, or workflow task..."
                      : "Ask LUNA Z anything..."
                  }
                  disabled={disabled}
                  autoComplete="off"
                  autoCorrect="on"
                  spellCheck="true"
                  rows={1}
                  className="max-h-36 min-h-[38px] sm:min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 sm:px-2.5 sm:py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none disabled:opacity-50 touch-manipulation leading-relaxed font-normal"
                  aria-label="Type message"
                />

                {/* 3. [ Conversational Voice AI Microphone Button ] */}
                <button
                  type="button"
                  id="btn-mic-voice"
                  onClick={() => onOpenVoice?.()}
                  disabled={disabled || isLoading}
                  className="group flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-50/70 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900 border border-sky-200/80 dark:border-sky-800 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  title="LUNA Z Voice Assistant"
                  aria-label="LUNA Z Voice Assistant"
                >
                  <EdonraVoiceMicIcon state="idle" size="md" />
                </button>

                {/* 4. [ Send / Stop Button ] */}
                {isLoading ? (
                  <button
                    type="button"
                    id="btn-stop-generating"
                    onClick={onStop}
                    className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-2xl bg-slate-800 text-white shadow-xs transition hover:bg-slate-900 active:scale-95 touch-manipulation cursor-pointer"
                    title="Stop generating"
                    aria-label="Stop generating"
                  >
                    <Square className="h-3.5 w-3.5 fill-white" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    id="btn-send-message"
                    disabled={!canSend}
                    className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 active:scale-95 touch-manipulation cursor-pointer"
                    title="Send message"
                    aria-label="Send"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>
      );
    }
  )
);
