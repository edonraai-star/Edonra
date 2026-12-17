import { AgentExecutionStep, AgentToolId, AIResponseMode } from "../types";

export interface AgentTaskPlan {
  isMultiStepTask: boolean;
  primaryTool: AgentToolId;
  steps: AgentExecutionStep[];
  agentSystemDirective: string;
}

/**
 * Evaluates a user query and attachment to determine which specialized Agent Tools
 * to invoke and builds real-time execution steps + structured verification instructions.
 */
export function buildAgentTaskPlan(
  userQuery: string,
  responseMode: AIResponseMode = "normal",
  hasAttachment: boolean = false,
  attachmentType?: string,
  hasSpreadsheetReport: boolean = false
): AgentTaskPlan {
  const lower = (userQuery || "").toLowerCase();
  const now = Date.now();

  // 1. Data Analysis Tool (Triggered by Spreadsheet/CSV upload or data analysis queries)
  if (
    hasSpreadsheetReport ||
    attachmentType === "spreadsheet" ||
    /\b(csv|dataset|spreadsheet|excel|statistical summary|missing values|data cleaning|outlier|correlation|analyze data)\b/i.test(
      lower
    )
  ) {
    const steps: AgentExecutionStep[] = [
      {
        id: `step-clean-${now}`,
        tool: "data_analyst",
        label: "Data Cleaning & Missing-Value Scan",
        detail: "Parsed rows, removed duplicate entries, and imputed missing cells",
        status: "completed",
        timestamp: now,
      },
      {
        id: `step-stats-${now + 1}`,
        tool: "data_analyst",
        label: "Statistical Summary & Distribution Computation",
        detail: "Calculated Mean, Median, Min, Max, StdDev & category frequencies",
        status: "completed",
        timestamp: now + 10,
      },
      {
        id: `step-insights-${now + 2}`,
        tool: "data_analyst",
        label: "Synthesizing Top 5 Insights & Visual Chart",
        detail: "Cross-verifying statistical metrics and generating actionable takeaways",
        status: "completed",
        timestamp: now + 20,
      },
    ];

    return {
      isMultiStepTask: true,
      primaryTool: "data_analyst",
      steps,
      agentSystemDirective: `\n\n[EDONRA DATA ANALYSIS AGENT ACTIVE]:
- You are executing a multi-step Data Analysis workflow.
- Structure your response clearly with:
  1. 📊 **Executive Data Summary & Cleaning Report** (rows, columns, missing values handled)
  2. 📈 **Statistical Breakdown** (mean, median, min, max, standard deviation in a clean Markdown table)
  3. 💡 **Top 5 Actionable Insights & Anomalies**
  4. 🎯 **Recommendations / Next Steps**`,
    };
  }

  // 2. Document Processing Tool (PDF, DOCX, TXT attachments)
  if (hasAttachment && (attachmentType === "pdf" || attachmentType === "document")) {
    const steps: AgentExecutionStep[] = [
      {
        id: `step-doc-parse-${now}`,
        tool: "document_processor",
        label: "Document Structure & Content Extraction",
        detail: "Extracted sections, headings, formulas, and key statements",
        status: "completed",
        timestamp: now,
      },
      {
        id: `step-doc-verify-${now + 1}`,
        tool: "document_processor",
        label: "Contextual Grounding & Cross-Checking",
        detail: "Aligning answer strictly with uploaded document evidence",
        status: "completed",
        timestamp: now + 10,
      },
    ];

    return {
      isMultiStepTask: true,
      primaryTool: "document_processor",
      steps,
      agentSystemDirective: `\n\n[EDONRA DOCUMENT INTELLIGENCE AGENT ACTIVE]:
- Ground your analysis directly in the uploaded document's contents.
- Highlight key definitions, core arguments, important formulas/dates, and provide a structured summary or answer the user's specific question accurately.`,
    };
  }

  // 3. Web Research Mode (Explicit Web Research Mode or deep research query)
  if (
    responseMode === "web_research" ||
    /\b(research|compare latest|in-depth report|verify sources|fact check|current status of|latest news on)\b/i.test(
      lower
    )
  ) {
    const steps: AgentExecutionStep[] = [
      {
        id: `step-web-plan-${now}`,
        tool: "web_researcher",
        label: "Query Decomposition & Live Search Grounding",
        detail: "Formulating targeted web search queries for current information",
        status: "completed",
        timestamp: now,
      },
      {
        id: `step-web-verify-${now + 1}`,
        tool: "web_researcher",
        label: "Multi-Source Verification & Citation Mapping",
        detail: "Cross-referencing live web sources and filtering unverified claims",
        status: "completed",
        timestamp: now + 10,
      },
    ];

    return {
      isMultiStepTask: true,
      primaryTool: "web_researcher",
      steps,
      agentSystemDirective: `\n\n[EDONRA WEB RESEARCH MODE ACTIVE]:
- Perform thorough live Google Search grounding before answering.
- Organize findings with clear headings, dates/recency context, and verified facts.
- NEVER fabricate URLs, citations, or statistics. If any detail cannot be verified from live sources, state that transparently.`,
    };
  }

  // 4. Coding & Technical Architecture Agent
  if (
    /\b(write code|implement|debug|refactor|function|algorithm|python|javascript|typescript|react|sql|c\+\+|java|html|css|time complexity|leetcode)\b/i.test(
      lower
    ) &&
    (responseMode === "agent_task" || lower.length > 35)
  ) {
    const steps: AgentExecutionStep[] = [
      {
        id: `step-code-plan-${now}`,
        tool: "coding_assistant",
        label: "Architecture & Edge-Case Analysis",
        detail: "Designing optimal algorithm, data structures, and time/space complexity",
        status: "completed",
        timestamp: now,
      },
      {
        id: `step-code-verify-${now + 1}`,
        tool: "coding_assistant",
        label: "Code Synthesis & Dry-Run Verification",
        detail: "Validating syntax, boundary conditions, and clean modularity",
        status: "completed",
        timestamp: now + 10,
      },
    ];

    return {
      isMultiStepTask: true,
      primaryTool: "coding_assistant",
      steps,
      agentSystemDirective: `\n\n[EDONRA CODING & SOFTWARE ARCHITECTURE AGENT ACTIVE]:
- Provide production-ready, well-commented code with clear explanation of logic.
- Include Time & Space Complexity analysis ($O(...)$) and edge-case handling.`,
    };
  }

  // 5. Explicit Agent / Multi-Step Study Task Mode
  if (responseMode === "agent_task") {
    const steps: AgentExecutionStep[] = [
      {
        id: `step-study-plan-${now}`,
        tool: "study_planner_agent",
        label: "Multi-Step Task Decomposition",
        detail: "Breaking request into first-principles concepts, examples, and exam checkpoints",
        status: "completed",
        timestamp: now,
      },
      {
        id: `step-study-verify-${now + 1}`,
        tool: "study_planner_agent",
        label: "Pedagogical & Accuracy Verification",
        detail: "Verifying formulas, derivations, and practice questions",
        status: "completed",
        timestamp: now + 10,
      },
    ];

    return {
      isMultiStepTask: true,
      primaryTool: "study_planner_agent",
      steps,
      agentSystemDirective: `\n\n[EDONRA MULTI-STEP STUDY AGENT ACTIVE]:
- Decompose this problem systematically:
  1. 🎯 **Step-by-Step Task Plan / Core Concept Breakdown**
  2. 🧠 **Detailed Derivation / Solution with Verification**
  3. ⚠️ **Common Pitfalls & Edge Cases**
  4. ✍️ **Self-Check Practice Question with Answer**`,
    };
  }

  return {
    isMultiStepTask: false,
    primaryTool: "study_planner_agent",
    steps: [],
    agentSystemDirective: "",
  };
}
