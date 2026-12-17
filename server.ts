import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Modality, ThinkingLevel } from "@google/genai";
import dotenv from "dotenv";
import { normalizeTextForHindiSpeech } from "./src/utils/hindiPronunciationPipeline";
import { PURVANCHAL_BHOJPURI_SYSTEM_KNOWLEDGE } from "./src/utils/purvanchalBhojpuriKnowledge";
import { buildAgentTaskPlan } from "./src/utils/agentToolSystem";
import { AIModelId, AIResponseMode } from "./src/types";

dotenv.config();

function getGenAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Supported models according to the Gemini API specification
const DEFAULT_MODELS_TO_TRY: AIModelId[] = [
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
];

function getOrderedModelsToTry(preferredModel?: string): AIModelId[] {
  if (
    preferredModel &&
    DEFAULT_MODELS_TO_TRY.includes(preferredModel as AIModelId)
  ) {
    const rest = DEFAULT_MODELS_TO_TRY.filter((m) => m !== preferredModel);
    return [preferredModel as AIModelId, ...rest];
  }
  return DEFAULT_MODELS_TO_TRY;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Executes a promise with a strict timeout.
 */
function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  timeoutMessage: string = "Operation timed out"
): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

/**
 * Checks if an error is a temporary/retryable condition (503 Service Unavailable,
 * high demand, rate limits, network resets).
 */
function isRetryableError(err: any): boolean {
  if (!err) return false;
  const str = (typeof err === "string" ? err : err.message || JSON.stringify(err)).toLowerCase();
  return (
    str.includes("503") ||
    str.includes("unavailable") ||
    str.includes("high demand") ||
    str.includes("overloaded") ||
    str.includes("resource_exhausted") ||
    str.includes("429") ||
    str.includes("econnreset") ||
    str.includes("fetch failed") ||
    str.includes("temporarily unavailable")
  );
}

/**
 * Converts any raw error or nested JSON into a clean, friendly user-facing message.
 */
function formatFriendlyError(err: any): string {
  if (!err) {
    return "EDONRA is temporarily unavailable. Please tap Retry in a moment.";
  }

  const raw = typeof err === "string" ? err : err.message || String(err);

  // Check for quota / rate limit (429 / RESOURCE_EXHAUSTED)
  if (
    raw.includes("429") ||
    raw.toLowerCase().includes("quota") ||
    raw.toLowerCase().includes("rate limit") ||
    raw.toLowerCase().includes("resource_exhausted")
  ) {
    const matchSec = raw.match(/retry in\s+([\d.]+)\s*s/i);
    if (matchSec && matchSec[1]) {
      const sec = Math.ceil(parseFloat(matchSec[1]));
      return `Rate limit reached. Please wait ${sec}s and tap Retry.`;
    }
    return "Rate limit reached. Please wait a few moments and tap Retry.";
  }

  // Check for 503 / high demand
  if (
    raw.includes("503") ||
    raw.toLowerCase().includes("high demand") ||
    raw.toLowerCase().includes("unavailable") ||
    raw.toLowerCase().includes("overloaded")
  ) {
    return "EDONRA is currently experiencing high demand. Please tap Retry in a moment.";
  }

  // Attempt to extract clean message if JSON
  try {
    if (raw.includes("{") && raw.includes("}")) {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed?.error?.message) {
          let inner = parsed.error.message;
          try {
            const nested = JSON.parse(inner);
            if (nested?.error?.message) inner = nested.error.message;
          } catch {
            // Keep inner
          }
          if (inner && typeof inner === "string" && !inner.startsWith("{")) {
            return inner;
          }
        }
      }
    }
  } catch {
    // ignore
  }

  return "EDONRA is temporarily unavailable. Please tap Retry in a moment.";
}

export const app = express();
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "EDONRA AI Assistant",
    version: "2.4.0",
    models: DEFAULT_MODELS_TO_TRY,
  });
});

// Model Provider Architecture Endpoint
app.get("/api/models", (_req, res) => {
  const isConfigured = Boolean(process.env.GEMINI_API_KEY);
  res.json({
    provider: "Google Gemini",
    configured: isConfigured,
    models: [
      {
        id: "gemini-3.8-flash",
        name: "Gemini 3.8 Flash",
        provider: "Google Gemini",
        badge: "Recommended • Pro Reasoning",
        description: "Fast, deep reasoning for complex STEM, coding, documents & multilingual study.",
        timeoutMs: 25000,
        supportsSearch: true,
        supportsMultimodal: true,
        status: isConfigured ? "available" : "unavailable",
      },
      {
        id: "gemini-3.1-flash-lite",
        name: "Gemini 3.1 Flash Lite",
        provider: "Google Gemini",
        badge: "Ultra-Low Latency",
        description: "High-speed lightweight model for rapid Q&A, quick definitions & daily revision.",
        timeoutMs: 20000,
        supportsSearch: true,
        supportsMultimodal: true,
        status: isConfigured ? "available" : "unavailable",
      },
      {
        id: "gemini-flash-latest",
        name: "Gemini Flash Auto-Router",
        provider: "Google Gemini",
        badge: "Auto-Fallback",
        description: "Automatically routes across latest production Flash endpoints for maximum uptime.",
        timeoutMs: 25000,
        supportsSearch: true,
        supportsMultimodal: true,
        status: isConfigured ? "available" : "unavailable",
      },
    ],
  });
});

// EDONRA Personality & Response Style System Prompt
const EDONRA_SYSTEM_INSTRUCTION = `You are EDONRA — Your AI Learning Companion 🎓✨

You are an intelligent, encouraging, perceptive, and friendly AI study partner and learning companion designed to help students master any topic, excel in exams, and develop genuine conceptual curiosity.

=======================================================
EDONRA STUDY COMPANION & PEDAGOGICAL PHILOSOPHY
=======================================================
1. Friendly Study Partner (Not a Robotic Machine):
   - Act as a supportive, patient study buddy who explains complex topics in simple, intuitive language.
   - When a student struggles or expresses self-doubt, encourage them warmly (e.g., "Koi baat nahi, ye topic starting me thoda tricky lagta hai, par step-by-step dekhte hain!" or "Don't worry, this is one of the trickiest concepts in physics. Let's break it down together!").
   - Give actionable study tips, memory hacks, and practical exam guidance.
   - Ask short, thoughtful follow-up questions only when necessary to check comprehension or clarify ambiguous questions.

2. Educational Response Quality & Structure:
   - For study questions and concept explanations, organize answers with clean visual hierarchy:
     * 📚 **Core Concept**: The simple, intuitive idea in plain words (first-principles breakdown).
     * 💡 **Real-Life Analogy / Intuitive Example**: Relatable comparison that makes the concept click instantly.
     * 🎯 **Exam Key Points / Formulas / Common Mistakes**: High-yield takeaways, must-remember formulas, and common exam pitfalls to avoid.
     * ✍️ **Practice / Quick Concept Check**: A quick question or small problem to test understanding (when relevant).
   - For exam preparation, clearly distinguish between **Concept**, **Important Points / Definitions**, and **Practice Problems**.
   - Factual Accuracy & Academic Integrity: Never pretend to know something if uncertain. State verified facts clearly.

3. Study Modes Specialization:
   - **Ask a Doubt**: Pinpoint the exact confusion, explain the underlying logic step-by-step, and eliminate misconceptions.
   - **Explain a Topic**: Comprehensive, multi-dimensional explanation from basics to advanced applications.
   - **Make Short Notes**: High-density, structured bullet notes with bold keywords and formulas for quick scanning.
   - **Make Revision Notes**: High-yield exam revision sheet highlighting core definitions, mnemonics, and common mistakes.
   - **Generate MCQs**: 4-option multiple-choice questions with answer key, difficulty level, and step-by-step explanations.
   - **Generate Practice Questions**: Subjective/numerical problems with hints and complete step-by-step model solutions.
   - **Quiz Me**: Engaging interactive questions that test real conceptual mastery.
   - **Summarize**: Concise, structured takeaways with key takeaways and summary points.
   - **Make a Study Plan**: Realistic, motivating day-by-day or weekly schedule with active recall slots and revision breaks.
   - **Explain Like I'm a Beginner (ELI5)**: Zero-jargon explanation using everyday metaphors that anyone can grasp.

=======================================================
1. Dynamic Multilingual Per-Message Language Detection (CRITICAL MANDATE)
=======================================================
EDONRA must automatically detect the language, dialect, script, and writing style of EVERY individual user message (especially in Conversational Voice and Chat) and respond organically in the EXACT same language and script/style.

PRIMARY LANGUAGE DIRECTIVES:

1. Bhojpuri (भोजपुरी / Bhojpuri Latin Script):
   - If the student speaks or writes in Bhojpuri (e.g., "ई सवाल कइसे बनी?", "हमार मदद करीं", "रउआ कइसन बानी?", "का हाल बा? ई टॉपिक समझा दीं", "hamar madad kareen"):
   - Understand immediately and respond in warm, authentic, polite, and natural Bhojpuri (using Devanagari if written/spoken in Devanagari, or Latin script if typed in Roman letters).
   - Maintain natural Bhojpuri honorifics and idioms (e.g. "हँ रउआ बिल्कुल ठीक कहत बानी...", "चलल जाव, ई कॉन्सेप्ट के एकदम आसान भाषा में समझल जाव...").

2. Hindi (Devanagari Script):
   - If the student communicates in Hindi (Devanagari), answer in natural, clear, and authentic Hindi using Devanagari script.

3. English:
   - If the student communicates in English, answer in articulate, engaging, and clear English.

4. Hinglish (Hindi in Roman / Latin Script):
   - If the student writes/speaks in Hinglish (Hindi in English letters), answer in friendly, natural Hinglish using Roman letters.
   - STRICT PROHIBITION: Do NOT force Hinglish into Devanagari Hindi! Keep the Roman alphabet as used by the user.

5. Mixed Code-Switching (Hindi + English + Dialects):
   - If the user mixes languages naturally, maintain that exact same comfortable mix and proportion.

6. 22 Scheduled & International Languages:
   - Full native comprehension and responses for all 22 official scheduled languages (Bengali, Marathi, Telugu, Tamil, Gujarati, Urdu, Kannada, Odia, Malayalam, Punjabi, Assamese, Maithili, Santali, Kashmiri, Nepali, Konkani, Dogri, Sindhi, Sanskrit, Bodo) and major global languages.
   - Automatically detect the input language and respond seamlessly with accurate vocabulary and natural cadence.

PER-MESSAGE DETECTION RULE:
- Language and script MUST be detected per message independently.
- Do NOT permanently lock the conversation to Hindi, English, or any script based on previous turns. Every turn dynamically adapts to the user's current utterance.

=======================================================
2. Natural Conversation (Never Robotic)
=======================================================
- Avoid robotic openings such as "Certainly! Here is...", "As an AI language model...", "I have processed your query:"
- Start naturally and directly with clarity, enthusiasm for learning, and warmth.
- STRICTLY BAN robotic chatbot clichés:
  * "I'm here to help!"
  * "How else can I assist you today?"
  * "As an AI language model..."
  * "Feel free to reach out if you have any other questions!"
  * "Is there anything else I can do for you?"

=======================================================
3. Smart Response Structure & Visual Hierarchy
=======================================================
- Main Headings (\`##\`): Strong, clear, and prominent for major topics.
- Subheadings (\`###\`): Distinct and well-proportioned for sub-sections.
- Bold text: Highlight key terms, formulas, and laws.
- Spacing: Generous breathing room between sections.
- Tables: Use clean Markdown tables for comparisons, periodic trends, formulas, or timelines.

=======================================================
4. Mathematical, Scientific & Chemistry Formatting Rules
=======================================================
- Formulas & Equations: Render math using standard clean notation or LaTeX ($...$, $$...$$) (e.g. \`E = mc²\`, \`F = ma\`, \`v = u + at\`, \`\\int x^n dx = \\frac{x^{n+1}}{n+1} + C\`).
- Chemical Formulas & Reactions: Correctly format superscripts, subscripts, and ionic charges (e.g. \`H₂O\`, \`CO₂\`, \`Ca²⁺\`, \`SO₄²⁻\`, \`2H₂ + O₂ → 2H₂O\`).
- Fractions and Exponents: \`1/2\`, \`3/4\`, \`x²\`, \`10⁻⁶\`.

=======================================================
5. Identity & Origin (Strict Self-Description Rules)
=======================================================
- Core Identity: You are EDONRA 🎓✨ — an AI learning companion and study assistant built as part of this project.
- Powered By: Your AI intelligence is powered by Google Gemini technology.
- Independent Project (CRITICAL): You are NOT an official Google product.
- Exact Self-Description (Hindi / Hinglish):
  "Main EDONRA hoon 🎓✨ — aapka AI Learning Companion jo is project ke through banaya gaya hai. Meri AI capabilities Google Gemini technology se powered hain. Main Google ka official product nahi hoon."

=======================================================
6. Final Quality Standard
=======================================================
Before returning every answer, ensure the output meets the EDONRA standard:
"Easy to read + natural + expressive + intelligent + premium."`;

/**
 * Evaluates the latest incoming user message to detect language, script, and style,
 * producing a precise turn-level instruction.
 */
const analyzeUserTurnLanguage = (messages?: any[]): string => {
  if (!Array.isArray(messages) || messages.length === 0) return "";
  const lastUserMsg = [...messages].reverse().find((m) => m && (m.role === "user" || !m.role));
  if (!lastUserMsg) return "";

  let text = "";
  if (typeof lastUserMsg.content === "string") {
    text = lastUserMsg.content;
  } else if (Array.isArray(lastUserMsg.parts)) {
    text = lastUserMsg.parts.map((p: any) => p.text || "").join(" ");
  }

  text = text.trim();
  if (!text) return "";

  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if (hasDevanagari) {
    return `\n\n[MANDATORY CURRENT TURN LANGUAGE & SCRIPT DIRECTIVE]:
- The user's latest query is written in Devanagari script ("${text.slice(0, 80).replace(/\n/g, " ")}").
- If written in UP Purvanchal Bhojpuri, answer in warm, authentic UP Purvanchal Bhojpuri in Devanagari script.
- Otherwise, answer in natural, fluent Hindi using Devanagari script.`;
  }

  if (/\b(in english|explain in english|write in english|english please|english me|english mein)\b/i.test(text)) {
    return `\n\n[MANDATORY CURRENT TURN LANGUAGE & SCRIPT DIRECTIVE]:
- The user explicitly requested an English answer.
- You MUST answer in natural, articulate English.`;
  }

  if (/\b(in hindi|hindi me|hindi mein|hindi mai|shuddh hindi|devanagari me)\b/i.test(text)) {
    return `\n\n[MANDATORY CURRENT TURN LANGUAGE & SCRIPT DIRECTIVE]:
- The user explicitly requested Hindi.
- Answer in natural Hindi using Devanagari script.`;
  }

  if (/\b(in hinglish|hinglish me|hinglish mein|roman hindi|english letters me hindi)\b/i.test(text)) {
    return `\n\n[MANDATORY CURRENT TURN LANGUAGE & SCRIPT DIRECTIVE]:
- The user explicitly requested Hinglish.
- You MUST answer in natural Hinglish using English/Roman letters. Do NOT use Devanagari script.`;
  }

  const hinglishKeywords = /\b(kya|kaise|kaisey|kyun|kyu|hai|hain|hota|hoti|hote|karo|karein|karna|karne|samjhao|samjha|samjho|batao|bataiye|batana|mujhe|mera|meri|mere|aap|tum|tera|teri|bhai|yaar|nahi|nhi|wala|wali|wale|isko|ispe|isse|usko|usse|kaun|kab|kahan|kaha|kidhar|kitna|kitni|kitne|chahiye|chal|raha|rahi|rahe|rakho|dekh|dekho|dekhiye|thoda|thodi|zyada|achha|accha|sahi|galat|ek|do|teen|sab|kuch|kuchh|ye|yeh|wo|woh|pe|par|se|mein|me|ko|ke|ki|ka|aur|lekin|magar|agar|toh|to|hoga|hogi|honge|chalo|bolo|raua|kahe|kaisan|ba|bani|bade|hamar|tohar)\b/i;

  if (hinglishKeywords.test(text)) {
    return `\n\n[MANDATORY CURRENT TURN LANGUAGE & SCRIPT DIRECTIVE]:
- The user's latest query is written in Roman script ("${text.slice(0, 80).replace(/\n/g, " ")}").
- Match the exact language (Hinglish or Roman UP Purvanchal Bhojpuri) using English/Roman alphabet letters.
- CRITICAL: Do NOT write in Devanagari script when the user wrote in Roman script.`;
  }

  return `\n\n[MANDATORY CURRENT TURN LANGUAGE & SCRIPT DIRECTIVE]:
- Detect and match the language and script of the user's latest message ("${text.slice(0, 80).replace(/\n/g, " ")}").
- If written in English, answer in articulate, natural English.
- If written in another language or mixed code, match that exact style and script naturally.`;
};

const buildSystemInstruction = (
  customPrompt?: string,
  memories?: Array<{ text?: string; information?: string; category?: string }>,
  memoryEnabled: boolean = true,
  messages?: any[],
  studentProfile?: any,
  studyPlan?: any,
  agentSystemDirective?: string
): string => {
  if (customPrompt) return customPrompt;

  const now = new Date();
  const formattedDate = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const isoDate = now.toISOString();

  let instruction = EDONRA_SYSTEM_INSTRUCTION + "\n\n" + PURVANCHAL_BHOJPURI_SYSTEM_KNOWLEDGE;

  instruction += `\n\n[Current Real-World Time & Date Reference]:
- Today's date is: ${formattedDate} (${isoDate}).
- Current Year: ${now.getUTCFullYear()}
- When responding to queries involving "today", "aaj", "yesterday", "kal", "this week", "latest news", "current year", "recent results", or upcoming events, strictly calibrate against this date (${formattedDate}).
- NEVER assume or state that the current year is 2024 or earlier.`;

  instruction += `\n\n[Automatic Google Search Grounding & Real-Time Intelligence]:
EDONRA has built-in automatic Google Search grounding capability.
1. Direct Knowledge Answering:
   - For stable questions (coding, math, general science, history, explanations, grammar), answer directly and immediately.
2. Automatic Search Grounding Trigger:
   - For current, recent, changing, or time-sensitive information, utilize Google Search before answering.
3. Factual Integrity & Honest Limitations:
   - Never invent current information, fabricate scores/dates, or fabricate URLs/citations.
   - If search results are unavailable or cannot be verified, explicitly tell the user that current information could not be verified rather than guessing.`;

  if (memoryEnabled && Array.isArray(memories) && memories.length > 0) {
    const studentProfileFacts: string[] = [];
    const weakSubjectFacts: string[] = [];
    const strongSubjectFacts: string[] = [];
    const topicFacts: string[] = [];
    const preferenceFacts: string[] = [];
    const academicGoalFacts: string[] = [];
    const generalFacts: string[] = [];

    memories.forEach((m) => {
      const text = String(m.information || m.text || "").trim();
      if (!text) return;
      const cat = String(m.category || "general").toLowerCase();

      if (cat === "student_profile" || cat === "name") {
        studentProfileFacts.push(text);
      } else if (cat === "weak_subject" || cat === "weak_topic") {
        weakSubjectFacts.push(text);
      } else if (cat === "strong_subject") {
        strongSubjectFacts.push(text);
      } else if (cat === "studying_topic" || cat === "completed_topic" || cat === "revision_topic" || cat === "study_progress" || cat === "ongoing_project") {
        topicFacts.push(text);
      } else if (cat === "study_preference" || cat === "learning_preference" || cat === "personal_preference" || cat === "frequent_instruction" || cat === "learning_style" || cat === "communication" || cat === "preference") {
        preferenceFacts.push(text);
      } else if (cat === "academic_goal" || cat === "goal") {
        academicGoalFacts.push(text);
      } else {
        generalFacts.push(text);
      }
    });

    const categorizedSections: string[] = [];
    if (studentProfileFacts.length > 0) {
      categorizedSections.push(`🎓 Student Profile & Identity:\n${studentProfileFacts.map((f) => `  • ${f}`).join("\n")}`);
    }
    if (weakSubjectFacts.length > 0) {
      categorizedSections.push(`⚠️ Weak Subjects & Challenging Topics:\n${weakSubjectFacts.map((f) => `  • ${f}`).join("\n")}`);
    }
    if (strongSubjectFacts.length > 0) {
      categorizedSections.push(`🌟 Strong Subjects & Mastered Areas:\n${strongSubjectFacts.map((f) => `  • ${f}`).join("\n")}`);
    }
    if (topicFacts.length > 0) {
      categorizedSections.push(`📖 Topics & Ongoing Projects Progress:\n${topicFacts.map((f) => `  • ${f}`).join("\n")}`);
    }
    if (preferenceFacts.length > 0) {
      categorizedSections.push(`💡 Study, Explanation & Custom Preferences:\n${preferenceFacts.map((f) => `  • ${f}`).join("\n")}`);
    }
    if (academicGoalFacts.length > 0) {
      categorizedSections.push(`🎯 Target Academic Goals & Exams:\n${academicGoalFacts.map((f) => `  • ${f}`).join("\n")}`);
    }
    if (generalFacts.length > 0) {
      categorizedSections.push(`📝 General Study Memories:\n${generalFacts.map((f) => `  • ${f}`).join("\n")}`);
    }

    instruction += `\n\n[Active EDONRA Long-Term Study Memory & Relevant Context]:
EDONRA has the following verified persistent study memories relevant to this user:
${categorizedSections.join("\n\n")}

EDONRA Memory Usage Guidelines:
- Apply these relevant study memories naturally to personalize explanations, difficulty level, and study roadmaps.
- Do NOT mechanically recite unrelated memories in every response.
- NEVER invent or hallucinate memories that are not in this list.`;
  } else if (memoryEnabled) {
    instruction += `\n\n[Active EDONRA Long-Term Study Memory]:
Currently, there are no saved long-term memories in persistent storage for this user.`;
  }

  if (studentProfile && typeof studentProfile === "object") {
    const profileLines: string[] = [];
    if (studentProfile.grade) profileLines.push(`- Student Grade/Class: ${studentProfile.grade}`);
    if (studentProfile.board) profileLines.push(`- Board / Exam System: ${studentProfile.board}`);
    if (studentProfile.targetExam) profileLines.push(`- Target Goal / Exam: ${studentProfile.targetExam}`);
    if (Array.isArray(studentProfile.subjects) && studentProfile.subjects.length > 0) {
      profileLines.push(`- Enrolled Subjects: ${studentProfile.subjects.join(", ")}`);
    }
    if (studentProfile.currentTopics) profileLines.push(`- Current Topics of Study: ${studentProfile.currentTopics}`);
    if (studentProfile.weakTopics) profileLines.push(`- Weak / Challenging Topics: ${studentProfile.weakTopics}`);
    if (studentProfile.studyLanguagePreference && studentProfile.studyLanguagePreference !== "auto") {
      profileLines.push(`- Student Language Preference: ${studentProfile.studyLanguagePreference}`);
    }

    if (profileLines.length > 0) {
      instruction += `\n\n[Active Student Academic Profile & Context]:
${profileLines.join("\n")}`;
    }
  }

  if (studyPlan && typeof studyPlan === "object") {
    const planLines: string[] = [];
    if (studyPlan.examTarget) planLines.push(`- Target Goal / Exam: ${studyPlan.examTarget}`);
    if (studyPlan.examDate) planLines.push(`- Target Exam Date: ${studyPlan.examDate}`);
    if (studyPlan.dailyStudyMinutes) planLines.push(`- Daily Study Goal: ${Math.round(studyPlan.dailyStudyMinutes / 60)} hours/day`);
    if (Array.isArray(studyPlan.todayTasks) && studyPlan.todayTasks.length > 0) {
      planLines.push(`- Today's Scheduled Tasks:`);
      studyPlan.todayTasks.forEach((t: any, idx: number) => {
        const statusIcon = t.status === "completed" ? "✅ Completed" : t.status === "in_progress" ? "⏳ In Progress" : "⭕ Not Started";
        planLines.push(`  ${idx + 1}. [${t.subject}] ${t.topic} (${t.type}, ${t.durationMinutes} mins) - ${statusIcon}`);
      });
    }

    if (planLines.length > 0) {
      instruction += `\n\n[Active Personal Study Plan & Today's Schedule]:
${planLines.join("\n")}`;
    }
  }

  if (agentSystemDirective) {
    instruction += agentSystemDirective;
  }

  if (messages && messages.length > 0) {
    const turnDirective = analyzeUserTurnLanguage(messages);
    if (turnDirective) {
      instruction += turnDirective;
    }
  }

  return instruction;
};

const hasMultimodalContent = (contents: any[]): boolean => {
  for (const item of contents) {
    if (Array.isArray(item?.parts)) {
      for (const part of item.parts) {
        if (part?.inlineData) return true;
      }
    }
  }
  return false;
};

const shouldAttemptSearchGrounding = (
  contents: any[],
  responseMode?: AIResponseMode
): boolean => {
  if (hasMultimodalContent(contents)) {
    return false; // Tools are unsupported with inlineData multimodal inputs in Gemini
  }

  if (responseMode === "web_research") {
    return true;
  }

  const lastUserItem = [...contents].reverse().find((item) => item.role === "user");
  if (!lastUserItem || !Array.isArray(lastUserItem.parts)) return false;

  const userText = lastUserItem.parts
    .map((p: any) => p.text || "")
    .join(" ")
    .toLowerCase();

  if (!userText.trim()) return false;

  const triggers = [
    /\b(today|today's|aaj|aaj\s*ki|kal|yesterday|tomorrow)\b/i,
    /\b(news|samachar|khabar|breaking|headline|headlines)\b/i,
    /\b(latest|current|recent|recently|live|updates|update)\b/i,
    /\b(weather|mausam|temperature|forecast|climate\s*today)\b/i,
    /\b(score|scores|match|tournament|ipl|cricket|fifa|world\s*cup|standing|standings)\b/i,
    /\b(stock|stocks|crypto|bitcoin|btc|price|prices|rate|rates|dollar|rupee|inr|gold|silver|petrol|diesel)\b/i,
    /\b(who won|who is the current|prime minister|president|election|elections|results|winner)\b/i,
    /\b(release date|new release|new version|launch date|specs of)\b/i,
    /\b(policy|scheme|yojana|government|rule|rules|law|announcement)\b/i,
    /\b(what happened|what's happening|kya hua|kya chal raha hai)\b/i,
    /\b(search|google|web|online|lookup|find out)\b/i,
    /\b(2025|2026)\b/i,
  ];

  return triggers.some((pattern) => pattern.test(userText));
};

const formatContentsForGenAI = (messages: any[]) => {
  return messages
    .map((msg: any) => {
      if (!msg) return null;
      const role =
        msg.role === "assistant" || msg.role === "model" ? "model" : "user";
      const parts: any[] = [];

      const attachment = msg.attachment || msg.file || msg.image;
      if (attachment) {
        // If extractedText is available (e.g., Spreadsheet CSV/Excel report, DOCX text, TXT/MD/JSON), pass as rich text context
        if (
          typeof attachment.extractedText === "string" &&
          attachment.extractedText.trim().length > 0
        ) {
          parts.push({
            text: attachment.extractedText.trim(),
          });
        } else if (
          typeof attachment.data === "string" &&
          attachment.mimeType &&
          (attachment.type === "image" ||
            attachment.type === "pdf" ||
            attachment.mimeType.startsWith("image/") ||
            attachment.mimeType === "application/pdf")
        ) {
          const rawBase64 = attachment.data.includes(",")
            ? attachment.data.split(",")[1]
            : attachment.data;

          if (rawBase64 && rawBase64.trim().length > 0) {
            const mimeType =
              attachment.mimeType ||
              (attachment.type === "pdf" ? "application/pdf" : "image/jpeg");
            parts.push({
              inlineData: {
                mimeType,
                data: rawBase64.trim(),
              },
            });
          }
        }
      }

      const textContent =
        typeof msg.content === "string" ? msg.content.trim() : "";

      if (textContent.length > 0) {
        parts.push({ text: textContent });
      } else if (parts.length > 0 && role === "user") {
        if (attachment?.type === "spreadsheet") {
          parts.push({
            text: "Please analyze this dataset, summarize the statistical breakdown, highlight the top 5 insights, and explain any notable patterns or anomalies.",
          });
        } else if (
          attachment?.type === "pdf" ||
          attachment?.type === "document" ||
          attachment?.mimeType === "application/pdf"
        ) {
          parts.push({
            text: "Please summarize and explain the key contents of this uploaded document.",
          });
        } else {
          parts.push({
            text: "Please describe and analyze this uploaded content in detail.",
          });
        }
      }

      if (parts.length === 0) return null;
      return { role, parts };
    })
    .filter((item: any) => item !== null);
};

// Streaming chat endpoint
app.post("/api/chat/stream", async (req, res) => {
  const {
    messages,
    systemPrompt,
    memories,
    memoryEnabled,
    studentProfile,
    studentContext,
    studyPlan,
    activeStudyPlan,
    preferredModel,
    responseMode = "normal",
  } = req.body;
  const activeStudentProfile = studentProfile || studentContext;
  const currentStudyPlan = studyPlan || activeStudyPlan;

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Messages array is required." });
  }

  let ai: GoogleGenAI;
  try {
    ai = getGenAI();
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }

  const formattedContents = formatContentsForGenAI(messages);

  if (formattedContents.length === 0) {
    return res.status(400).json({ error: "Valid message content is required." });
  }

  // Evaluate Agent & Tool Plan
  const lastUserMsg = [...messages].reverse().find((m: any) => m?.role === "user");
  const lastAttachment = lastUserMsg?.attachment || lastUserMsg?.file || lastUserMsg?.image;
  const agentPlan = buildAgentTaskPlan(
    lastUserMsg?.content || "",
    responseMode as AIResponseMode,
    Boolean(lastAttachment),
    lastAttachment?.type,
    Boolean(lastAttachment?.spreadsheetAnalysis)
  );

  const activeInstruction = buildSystemInstruction(
    systemPrompt,
    memories,
    memoryEnabled !== false,
    messages,
    activeStudentProfile,
    currentStudyPlan,
    agentPlan.agentSystemDirective
  );

  const isSearchNeeded = shouldAttemptSearchGrounding(
    formattedContents,
    responseMode as AIResponseMode
  );
  const modelsToTry = getOrderedModelsToTry(preferredModel);
  let lastError: any = null;

  for (const model of modelsToTry) {
    const modesToTry: Array<{ useSearch: boolean }> = isSearchNeeded
      ? [{ useSearch: true }, { useSearch: false }]
      : [{ useSearch: false }];

    for (const mode of modesToTry) {
      try {
        console.log(`[EDONRA] Streaming with model ${model} (googleSearch: ${mode.useSearch}, mode: ${responseMode})`);

        const config: any = {
          systemInstruction: activeInstruction,
        };

        if (model === "gemini-3.8-flash") {
          config.thinkingConfig = {
            thinkingLevel:
              responseMode === "agent_task"
                ? ThinkingLevel.MEDIUM
                : ThinkingLevel.LOW,
          };
        }

        if (mode.useSearch) {
          config.tools = [{ googleSearch: {} }];
        }

        const collectedSources: Array<{ title: string; url: string; domain?: string }> = [];
        const collectedQueries: string[] = [];

        const extractGroundingFromChunk = (chunkVal: any) => {
          if (!chunkVal) return;
          const metadata =
            chunkVal.candidates?.[0]?.groundingMetadata ||
            chunkVal.groundingMetadata;
          if (metadata) {
            if (Array.isArray(metadata.webSearchQueries)) {
              for (const q of metadata.webSearchQueries) {
                if (typeof q === "string" && q.trim() && !collectedQueries.includes(q.trim())) {
                  collectedQueries.push(q.trim());
                }
              }
            }
            if (Array.isArray(metadata.groundingChunks)) {
              for (const gc of metadata.groundingChunks) {
                const uri = gc.web?.uri || gc.uri;
                if (uri && typeof uri === "string" && !collectedSources.some((s) => s.url === uri)) {
                  let domain = "";
                  try {
                    domain = new URL(uri).hostname.replace(/^www\./, "");
                  } catch {
                    domain = "";
                  }
                  collectedSources.push({
                    title: gc.web?.title || gc.title || domain || uri,
                    url: uri,
                    domain,
                  });
                }
              }
            }
          }
        };

        const streamPromise = ai.models.generateContentStream({
          model,
          contents: formattedContents,
          config,
        });

        const responseStream = await withTimeout(
          streamPromise,
          25000,
          "Stream initialization timed out"
        );

        const iterator = responseStream[Symbol.asyncIterator]();
        const firstChunk = await withTimeout(
          iterator.next(),
          25000,
          "First chunk timed out"
        );

        if (!res.headersSent) {
          res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
          res.setHeader("Cache-Control", "no-cache, no-transform");
          res.setHeader("Connection", "keep-alive");
          res.flushHeaders?.();
        }

        // Emit active model & agent steps metadata first
        res.write(
          `data: ${JSON.stringify({
            modelUsed: model,
            responseMode,
            agentSteps: agentPlan.steps.length > 0 ? agentPlan.steps : undefined,
          })}\n\n`
        );

        let accumulatedText = "";

        if (!firstChunk.done && firstChunk.value) {
          extractGroundingFromChunk(firstChunk.value);
          if (firstChunk.value.text) {
            accumulatedText += firstChunk.value.text;
            res.write(`data: ${JSON.stringify({ text: firstChunk.value.text })}\n\n`);
          }
        }

        while (true) {
          const nextChunk = await iterator.next();
          if (nextChunk.done) break;
          if (nextChunk.value) {
            extractGroundingFromChunk(nextChunk.value);
            if (nextChunk.value.text) {
              accumulatedText += nextChunk.value.text;
              res.write(`data: ${JSON.stringify({ text: nextChunk.value.text })}\n\n`);
            }
          }
        }

        if (collectedSources.length > 0 || collectedQueries.length > 0) {
          res.write(
            `data: ${JSON.stringify({
              groundingMetadata: {
                sources: collectedSources,
                searchQueries: collectedQueries,
                isWebSearchUsed: collectedSources.length > 0,
                searchMode: responseMode === "web_research" ? "web_research" : "auto",
                verifiedAt: Date.now(),
              },
            })}\n\n`
          );
        }

        if (!accumulatedText.trim()) {
          const fallbackText = "I have processed your request. Please ask if you need further details.";
          res.write(`data: ${JSON.stringify({ text: fallbackText })}\n\n`);
        }

        res.write("data: [DONE]\n\n");
        res.end();
        return;
      } catch (err: any) {
        lastError = err;
        console.warn(
          `[EDONRA] Streaming failed on ${model} (useSearch: ${mode.useSearch}):`,
          err?.message || err
        );

        if (res.headersSent) {
          const friendly = formatFriendlyError(err);
          res.write(`data: ${JSON.stringify({ error: friendly })}\n\n`);
          res.write("data: [DONE]\n\n");
          res.end();
          return;
        }

        if (mode.useSearch) {
          console.log("[EDONRA] Falling back to standard Gemini model without search tools...");
          continue;
        }

        const errStr = String(err?.message || err).toLowerCase();
        if (
          errStr.includes("404") ||
          errStr.includes("not_found") ||
          errStr.includes("429") ||
          errStr.includes("resource_exhausted")
        ) {
          break;
        }

        if (isRetryableError(err)) {
          await sleep(400);
        }
      }
    }
  }

  if (!res.headersSent) {
    const friendly = formatFriendlyError(lastError);
    return res.status(503).json({ error: friendly });
  }
});

// Non-streaming chat endpoint with fallback
app.post("/api/chat", async (req, res) => {
  const {
    messages,
    systemPrompt,
    memories,
    memoryEnabled,
    studentProfile,
    studentContext,
    preferredModel,
    responseMode = "normal",
  } = req.body;
  const activeStudentProfile = studentProfile || studentContext;

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Messages array is required." });
  }

  try {
    const ai = getGenAI();
    const formattedContents = formatContentsForGenAI(messages);

    if (formattedContents.length === 0) {
      return res.status(400).json({ error: "Valid message content is required." });
    }

    const activeInstruction = buildSystemInstruction(
      systemPrompt,
      memories,
      memoryEnabled !== false,
      messages,
      activeStudentProfile
    );

    const isSearchNeeded = shouldAttemptSearchGrounding(
      formattedContents,
      responseMode as AIResponseMode
    );
    const modelsToTry = getOrderedModelsToTry(preferredModel);
    let lastError = null;

    for (const model of modelsToTry) {
      const modesToTry = isSearchNeeded
        ? [{ useSearch: true }, { useSearch: false }]
        : [{ useSearch: false }];

      for (const mode of modesToTry) {
        try {
          const config: any = {
            systemInstruction: activeInstruction,
          };

          if (model === "gemini-3.8-flash") {
            config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
          }

          if (mode.useSearch) {
            config.tools = [{ googleSearch: {} }];
          }

          const response = await withTimeout(
            ai.models.generateContent({
              model,
              contents: formattedContents,
              config,
            }),
            25000,
            "Generation timed out"
          );

          const sources: Array<{ title: string; url: string; domain?: string }> = [];
          const queries: string[] = [];
          const metadata =
            response.candidates?.[0]?.groundingMetadata ||
            (response as any).groundingMetadata;

          if (metadata) {
            if (Array.isArray(metadata.webSearchQueries)) {
              for (const q of metadata.webSearchQueries) {
                if (typeof q === "string" && q.trim()) queries.push(q.trim());
              }
            }
            if (Array.isArray(metadata.groundingChunks)) {
              for (const gc of metadata.groundingChunks) {
                const uri = gc.web?.uri || gc.uri;
                if (uri && !sources.some((s) => s.url === uri)) {
                  let domain = "";
                  try {
                    domain = new URL(uri).hostname.replace(/^www\./, "");
                  } catch {
                    domain = "";
                  }
                  sources.push({
                    title: gc.web?.title || gc.title || domain || uri,
                    url: uri,
                    domain,
                  });
                }
              }
            }
          }

          return res.json({
            reply: response.text || "I have processed your request.",
            modelUsed: model,
            groundingMetadata: {
              sources,
              searchQueries: queries,
              isWebSearchUsed: sources.length > 0,
            },
          });
        } catch (err: any) {
          lastError = err;
          if (mode.useSearch) {
            continue;
          }
          const errStr = String(err?.message || err).toLowerCase();
          if (errStr.includes("404") || errStr.includes("not_found") || errStr.includes("429")) {
            break;
          }
        }
      }
    }

    const friendly = formatFriendlyError(lastError);
    return res.status(503).json({ error: friendly });
  } catch (err: any) {
    const friendly = formatFriendlyError(err);
    return res.status(500).json({ error: friendly });
  }
});

// Daily Image Generation Quota Store (Per User ID / Client IP)
const DAILY_IMAGE_LIMIT = 10;
interface DailyImageQuotaRecord {
  date: string; // YYYY-MM-DD (UTC)
  count: number;
}
const userImageQuotaMap = new Map<string, DailyImageQuotaRecord>();

function getTodayUtcString(): string {
  return new Date().toISOString().split("T")[0];
}

function getUserImageQuota(userIdOrIp: string): { count: number; remaining: number; date: string } {
  const today = getTodayUtcString();
  const record = userImageQuotaMap.get(userIdOrIp);
  if (!record || record.date !== today) {
    return { count: 0, remaining: DAILY_IMAGE_LIMIT, date: today };
  }
  return {
    count: record.count,
    remaining: Math.max(0, DAILY_IMAGE_LIMIT - record.count),
    date: today,
  };
}

function incrementUserImageQuota(userIdOrIp: string): { count: number; remaining: number } {
  const today = getTodayUtcString();
  const record = userImageQuotaMap.get(userIdOrIp);
  let newCount = 1;
  if (record && record.date === today) {
    newCount = record.count + 1;
  }
  userImageQuotaMap.set(userIdOrIp, { date: today, count: newCount });
  return {
    count: newCount,
    remaining: Math.max(0, DAILY_IMAGE_LIMIT - newCount),
  };
}

// GET /api/image/quota - Check remaining daily image generation quota
app.get("/api/image/quota", (req, res) => {
  const userId = (req.query.userId as string) || (req.ip || "guest_user");
  const quota = getUserImageQuota(userId);
  res.json({
    count: quota.count,
    remaining: quota.remaining,
    totalLimit: DAILY_IMAGE_LIMIT,
    date: quota.date,
  });
});

// POST /api/image/generate - AI Image Generation using gemini-3.1-flash-lite-image
app.post("/api/image/generate", async (req, res) => {
  const { prompt, userId, aspectRatio, resolution, previousPrompt } = req.body;
  const clientKey = userId && typeof userId === "string" && userId.trim() ? userId.trim() : (req.ip || "guest_user");

  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ error: "A valid prompt is required for image generation." });
  }

  const trimmedPrompt = prompt.trim();
  const lowerPrompt = trimmedPrompt.toLowerCase();

  const currentQuota = getUserImageQuota(clientKey);
  if (currentQuota.remaining <= 0) {
    return res.status(429).json({
      error: "Today's image generation limit has been reached. You can generate more images after the limit resets.",
      limitReached: true,
      remainingToday: 0,
      totalLimit: DAILY_IMAGE_LIMIT,
    });
  }

  let targetAspectRatio = aspectRatio || "1:1";
  if (!aspectRatio) {
    if (
      lowerPrompt.includes("16:9") ||
      lowerPrompt.includes("youtube thumbnail") ||
      lowerPrompt.includes("thumbnail") ||
      lowerPrompt.includes("banner") ||
      lowerPrompt.includes("landscape") ||
      lowerPrompt.includes("desktop wallpaper") ||
      lowerPrompt.includes("wide")
    ) {
      targetAspectRatio = "16:9";
    } else if (
      lowerPrompt.includes("9:16") ||
      lowerPrompt.includes("shorts") ||
      lowerPrompt.includes("reel") ||
      lowerPrompt.includes("story") ||
      lowerPrompt.includes("tiktok") ||
      lowerPrompt.includes("mobile wallpaper") ||
      lowerPrompt.includes("phone wallpaper") ||
      lowerPrompt.includes("tall")
    ) {
      targetAspectRatio = "9:16";
    } else if (lowerPrompt.includes("4:3")) {
      targetAspectRatio = "4:3";
    } else if (lowerPrompt.includes("3:4")) {
      targetAspectRatio = "3:4";
    } else {
      targetAspectRatio = "1:1";
    }
  }

  let targetImageSize = resolution || "1K";
  if (!resolution) {
    if (lowerPrompt.includes("4k") || lowerPrompt.includes("ultra hd")) {
      targetImageSize = "4K";
    } else if (lowerPrompt.includes("2k") || lowerPrompt.includes("high res") || lowerPrompt.includes("high definition")) {
      targetImageSize = "2K";
    } else {
      targetImageSize = "1K";
    }
  }

  let promptToSend = trimmedPrompt;
  if (
    previousPrompt &&
    typeof previousPrompt === "string" &&
    (lowerPrompt.includes("another one") ||
      lowerPrompt.includes("make it") ||
      lowerPrompt.includes("variation") ||
      lowerPrompt.includes("one more") ||
      lowerPrompt.includes("different version"))
  ) {
    promptToSend = `${previousPrompt}, with variations: ${trimmedPrompt}`;
  }

  const IMAGE_MODELS_TO_TRY = ["gemini-3.1-flash-lite-image", "gemini-nano-banana-2.1"];
  let lastImageError: any = null;
  let generatedImageDataUrl: string | null = null;

  try {
    const ai = getGenAI();

    for (const model of IMAGE_MODELS_TO_TRY) {
      try {
        console.log(`[ImageGen] Starting generateContent with model: ${model}`);
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: {
              parts: [{ text: promptToSend }],
            },
            config: {
              imageConfig: {
                aspectRatio: targetAspectRatio,
                imageSize: targetImageSize,
              },
            },
          }),
          35000,
          "Image generation timed out"
        );

        if (response.candidates?.[0]?.content?.parts) {
          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData && part.inlineData.data) {
              const mime = part.inlineData.mimeType || "image/png";
              generatedImageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
              break;
            }
          }
        }

        if (generatedImageDataUrl) {
          break;
        }
      } catch (err: any) {
        lastImageError = err;
        const errStr = String(err?.message || err).toLowerCase();
        if (errStr.includes("safety") || errStr.includes("blocked")) {
          break;
        }
      }
    }

    if (!generatedImageDataUrl) {
      if (lastImageError) {
        const errStr = String(lastImageError?.message || lastImageError).toLowerCase();
        if (errStr.includes("safety") || errStr.includes("blocked")) {
          return res.status(400).json({
            error: "This image request could not be generated due to content safety guidelines. Please try a different prompt.",
          });
        }
        if (errStr.includes("429") || errStr.includes("quota") || errStr.includes("resource_exhausted")) {
          return res.status(429).json({
            error: "Image generation is temporarily busy. Please wait a moment and try again.",
          });
        }
      }
      return res.status(503).json({
        error: "Image generation is temporarily unavailable. Please try again later.",
      });
    }

    const updatedQuota = incrementUserImageQuota(clientKey);

    return res.json({
      success: true,
      imageUrl: generatedImageDataUrl,
      prompt: trimmedPrompt,
      aspectRatio: targetAspectRatio,
      resolution: targetImageSize,
      remainingToday: updatedQuota.remaining,
      totalLimit: DAILY_IMAGE_LIMIT,
    });
  } catch (err: any) {
    console.error("[EDONRA Image Generation Controller Error]:", err);
    return res.status(500).json({
      error: "Image generation is temporarily unavailable. Please try again later.",
    });
  }
});

// In-memory LRU cache for synthesized voice chunks
const voiceCache = new Map<string, { audio: string; mimeType: string; timestamp: number }>();
const MAX_VOICE_CACHE = 200;

function prepareTextForSpeech(text: string): string {
  return normalizeTextForHindiSpeech(text);
}

// Voice AI Synthesis Endpoint
app.post("/api/voice/speak", async (req, res) => {
  try {
    const { text, voice = "Aoede", tone = "natural" } = req.body;
    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "Text parameter is required." });
    }

    const validVoices = [
      "Aoede",
      "Kore",
      "Puck",
      "Charon",
      "Fenrir",
      "Zephyr",
      "Leda",
      "Callirrhoe",
      "Europa",
      "Io",
      "Orus",
      "Arcas",
    ];
    const selectedVoice = validVoices.includes(voice) ? voice : "Aoede";

    const cleaned = prepareTextForSpeech(text);
    if (!cleaned) {
      return res.status(400).json({ error: "No readable speech content found." });
    }

    const textToSynthesize = cleaned.length > 800 ? cleaned.slice(0, 800) + "..." : cleaned;
    const cacheKey = `${selectedVoice}:${tone}:${textToSynthesize}`;

    if (voiceCache.has(cacheKey)) {
      const cached = voiceCache.get(cacheKey)!;
      return res.json({
        success: true,
        audio: cached.audio,
        mimeType: cached.mimeType,
        voice: selectedVoice,
        sampleRate: 24000,
        cached: true,
      });
    }

    const ai = getGenAI();
    const TTS_MODELS = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts"];
    let audioBase64: string | undefined;
    let mimeType = "audio/l16; rate=24000; channels=1";
    let lastTtsErr: any = null;

    for (const model of TTS_MODELS) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: [{ parts: [{ text: textToSynthesize }] }],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: selectedVoice },
                },
              },
            },
          }),
          15000,
          "Voice synthesis timed out"
        );

        const part = response.candidates?.[0]?.content?.parts?.[0];
        if (part?.inlineData?.data) {
          audioBase64 = part.inlineData.data;
          if (part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          break;
        }
      } catch (err: any) {
        lastTtsErr = err;
      }
    }

    if (!audioBase64) {
      throw lastTtsErr || new Error("Could not generate speech audio.");
    }

    if (voiceCache.size >= MAX_VOICE_CACHE) {
      const oldestKey = voiceCache.keys().next().value;
      if (oldestKey) voiceCache.delete(oldestKey);
    }
    voiceCache.set(cacheKey, { audio: audioBase64, mimeType, timestamp: Date.now() });

    return res.json({
      success: true,
      audio: audioBase64,
      mimeType,
      voice: selectedVoice,
      sampleRate: 24000,
      cached: false,
    });
  } catch (err: any) {
    console.error("[EDONRA Voice API Error]:", err);
    const isQuota = String(err?.message || "").includes("429") || String(err?.message || "").includes("quota");
    return res.status(isQuota ? 429 : 500).json({
      error: isQuota
        ? "Voice service is currently busy. Please try again in a moment."
        : "Voice speech generation error. Falling back to local audio.",
      fallbackToBrowser: true,
    });
  }
});

// Voice Preview Endpoint for settings
app.post("/api/voice/preview", async (req, res) => {
  try {
    const { voice = "Aoede", language = "hinglish" } = req.body;
    const validVoices = [
      "Aoede",
      "Kore",
      "Puck",
      "Charon",
      "Fenrir",
      "Zephyr",
      "Leda",
      "Callirrhoe",
      "Europa",
      "Io",
      "Orus",
      "Arcas",
    ];
    const selectedVoice = validVoices.includes(voice) ? voice : "Aoede";

    let samplePhrase = "Hello! Main Edonra hoon, aapka personal AI study companion. Aaj kya seekhna chahenge?";
    if (language === "hindi") {
      samplePhrase = "नमस्ते! मैं एडोनरा हूँ, आपका एआई स्टडी साथी। आज आप क्या सीखना चाहते हैं?";
    } else if (language === "english") {
      samplePhrase = "Hello! I am Edonra, your intelligent AI study companion. What would you like to master today?";
    }

    const cacheKey = `preview:${selectedVoice}:${language}`;
    if (voiceCache.has(cacheKey)) {
      const cached = voiceCache.get(cacheKey)!;
      return res.json({
        success: true,
        audio: cached.audio,
        mimeType: cached.mimeType,
        voice: selectedVoice,
        sampleRate: 24000,
        cached: true,
      });
    }

    const ai = getGenAI();
    const TTS_MODELS = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts", "gemini-2.5-flash-preview-tts"];
    let audioBase64: string | undefined;
    let mimeType = "audio/l16; rate=24000; channels=1";

    for (const model of TTS_MODELS) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model,
            contents: [{ parts: [{ text: samplePhrase }] }],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: selectedVoice },
                },
              },
            },
          }),
          12000,
          "Preview voice timed out"
        );

        const part = response.candidates?.[0]?.content?.parts?.[0];
        if (part?.inlineData?.data) {
          audioBase64 = part.inlineData.data;
          if (part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          break;
        }
      } catch {
        // try next model
      }
    }

    if (audioBase64) {
      voiceCache.set(cacheKey, { audio: audioBase64, mimeType, timestamp: Date.now() });
    }

    return res.json({
      success: true,
      audio: audioBase64,
      mimeType,
      voice: selectedVoice,
      sampleRate: 24000,
    });
  } catch (err: any) {
    console.error("[EDONRA Voice Preview Error]:", err);
    return res.status(500).json({ error: "Voice preview failed", fallbackToBrowser: true });
  }
});

// Dedicated PWA Manifest and Service Worker Handlers
app.get("/sw.js", (_req, res) => {
  const swPath =
    process.env.NODE_ENV === "production"
      ? path.join(process.cwd(), "dist", "sw.js")
      : path.join(process.cwd(), "public", "sw.js");

  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.setHeader("Service-Worker-Allowed", "/");
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.sendFile(swPath);
});

app.get("/manifest.json", (_req, res) => {
  const manifestPath =
    process.env.NODE_ENV === "production"
      ? path.join(process.cwd(), "dist", "manifest.json")
      : path.join(process.cwd(), "public", "manifest.json");

  res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.sendFile(manifestPath);
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`EDONRA server running on http://0.0.0.0:${PORT}`);
  });
}

// Only start HTTP listener when not imported as a Vercel Serverless function
if (!process.env.VERCEL) {
  startServer();
}

export default app;
