export interface WebSource {
  title: string;
  url: string;
  domain?: string;
  snippet?: string;
  publishedDate?: string;
}

export interface GroundingMetadata {
  searchQueries?: string[];
  sources?: WebSource[];
  isWebSearchUsed?: boolean;
  searchMode?: 'auto' | 'web_research';
  verifiedAt?: number;
}

export type AIModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-3.8-flash'
  | 'gemini-3.1-flash-lite'
  | 'gemini-flash-latest'
  | 'openai:gpt-4o-mini'
  | 'anthropic:claude-3-5-sonnet-latest'
  | 'perplexity:sonar'
  | 'deepseek:deepseek-chat'
  | 'grok:grok-2-latest'
  | 'groq:llama-3.3-70b-versatile';

export type AIResponseMode = 'normal' | 'web_research' | 'agent_task';

export interface AIModelConfig {
  id: AIModelId;
  name: string;
  provider:
    | 'Google Gemini'
    | 'OpenAI'
    | 'Anthropic'
    | 'Perplexity'
    | 'DeepSeek'
    | 'Grok'
    | 'Groq';
  badge: string;
  description: string;
  timeoutMs: number;
  supportsSearch: boolean;
  supportsMultimodal: boolean;
  status: 'available' | 'degraded' | 'unavailable';
  requiresPluginId?: string;
}

export type AgentToolId =
  | 'coding_assistant'
  | 'web_researcher'
  | 'data_analyst'
  | 'study_planner_agent'
  | 'document_processor';

export interface AgentExecutionStep {
  id: string;
  tool: AgentToolId;
  label: string;
  detail?: string;
  status: 'running' | 'completed' | 'error';
  timestamp: number;
}

export interface ColumnStatistic {
  column: string;
  type: 'numeric' | 'categorical' | 'empty';
  totalCount: number;
  missingCount: number;
  uniqueCount: number;
  mean?: number;
  median?: number;
  min?: number;
  max?: number;
  stdDev?: number;
  topValues?: Array<{ value: string; count: number }>;
}

export interface SpreadsheetChartPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

export interface SpreadsheetAnalysisReport {
  fileName: string;
  totalRows: number;
  cleanedRows: number;
  removedDuplicateRows: number;
  totalColumns: number;
  missingValuesCount: number;
  columns: ColumnStatistic[];
  topInsights: string[];
  chartTitle: string;
  chartXLabel: string;
  chartYLabel: string;
  chartData: SpreadsheetChartPoint[];
  cleanedCsvContent: string;
  sampleMarkdownTable: string;
}

export interface MessageAttachment {
  type: 'image' | 'pdf' | 'document' | 'spreadsheet';
  data: string; // base64 data URL or pure base64
  mimeType: string; // e.g. 'application/pdf', 'image/jpeg', 'text/csv'
  name: string;
  size?: number;
  formattedSize?: string;
  extractedText?: string; // Extracted text from TXT, CSV, DOCX, JSON, etc.
  spreadsheetAnalysis?: SpreadsheetAnalysisReport;
}

// Backward compatibility alias for MessageImage
export type MessageImage = MessageAttachment;

export interface GeneratedImage {
  url: string; // Base64 data URL or pure URL
  prompt: string;
  revisedPrompt?: string;
  aspectRatio?: string; // '1:1' | '16:9' | '9:16' | '4:3' | '3:4'
  resolution?: string; // '1K' | '2K' | '4K'
  createdAt?: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachment?: MessageAttachment;
  image?: MessageAttachment; // for backwards compatibility
  file?: MessageAttachment;
  generatedImage?: GeneratedImage;
  isImageGeneration?: boolean;
  remainingDailyImages?: number;
  timestamp: number;
  status?: 'sending' | 'streaming' | 'complete' | 'error';
  error?: string;
  isWebSearchEnabled?: boolean;
  responseMode?: AIResponseMode;
  modelUsed?: string;
  agentSteps?: AgentExecutionStep[];
  spreadsheetAnalysis?: SpreadsheetAnalysisReport;
  groundingMetadata?: GroundingMetadata;
  sources?: WebSource[];
}

export interface ChatSession {
  id: string;
  userId?: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

export type MemoryCategory =
  | 'personal_preference'
  | 'learning_preference'
  | 'study_progress'
  | 'ongoing_project'
  | 'frequent_instruction'
  | 'conversation_context'
  | 'student_profile'
  | 'weak_subject'
  | 'strong_subject'
  | 'weak_topic'
  | 'completed_topic'
  | 'studying_topic'
  | 'revision_topic'
  | 'study_preference'
  | 'academic_goal'
  | 'learning_style'
  | 'name'
  | 'preference'
  | 'communication'
  | 'general';

export interface MemoryItem {
  id: string;
  memoryId?: string; // Firestore document ID alias
  userId?: string; // Isolated owner UID
  category: MemoryCategory;
  information: string; // The saved information fact
  text: string; // Backward compatibility alias for information
  createdAt: number;
  updatedAt?: number;
  autoDetected?: boolean;
}

export interface MemoryProposal {
  id: string;
  fact: string;
  category: MemoryCategory;
  sourceText: string;
  timestamp: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  picture?: string;
  givenName?: string;
  provider: 'google';
  signedInAt: number;
}

export interface StudentProfile {
  grade?: string; // e.g. "Class 10", "Class 12", "Undergraduate"
  board?: string; // e.g. "CBSE", "ICSE", "State Board", "IB", "College"
  targetExam?: string; // e.g. "Boards 2026", "JEE Main", "NEET", "CUET", "UPSC"
  subjects?: string[]; // e.g. ["Physics", "Mathematics", "Chemistry"]
  currentTopics?: string; // e.g. "Electromagnetism, Differential Calculus"
  weakTopics?: string; // e.g. "Organic reaction mechanisms, Integration"
  studyLanguagePreference?: 'auto' | 'english' | 'hindi' | 'hinglish';
  updatedAt?: number;
}

export type StudyModeId =
  | 'ask-doubt'
  | 'explain-topic'
  | 'short-notes'
  | 'revision-notes'
  | 'generate-mcqs'
  | 'practice-questions'
  | 'quiz-me'
  | 'summarize'
  | 'study-plan'
  | 'explain-beginner';

export type StudyModeConfig = {
  id: StudyModeId;
  label: string;
  shortLabel: string;
  iconName: string;
  description: string;
  placeholder: string;
  promptPrefix: string;
  badgeColor: string;
};

export type StudyTaskType = 'learn' | 'practice' | 'revision' | 'test';

export type StudyTaskStatus = 'not_started' | 'in_progress' | 'completed';

export interface StudyTask {
  id: string;
  subject: string;
  topic: string;
  durationMinutes: number; // Duration in minutes (e.g. 45)
  type: StudyTaskType; // 'learn' | 'practice' | 'revision' | 'test'
  status: StudyTaskStatus; // 'not_started' | 'in_progress' | 'completed'
  date: string; // ISO Date YYYY-MM-DD
  notes?: string;
  isWeakTopic?: boolean;
  revisionStep?: number; // 1 = Initial, 2 = Short Revision, 3 = Practice, 4 = Final Recall
  completedAt?: number;
  rescheduledFromDate?: string;
}

export interface TopicConfig {
  id: string;
  name: string;
  isWeak?: boolean;
  estimatedHours?: number;
}

export interface SubjectPlanConfig {
  id: string;
  name: string;
  isWeak?: boolean;
  color?: string; // Theme color (indigo, rose, emerald, amber, purple, sky)
  topics: TopicConfig[];
}

export interface StudentGoal {
  id: string;
  userId?: string;
  title: string;
  description?: string;
  targetDate?: string; // YYYY-MM-DD
  progress: number; // 0 - 100
  isCompleted: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface StudyPlan {
  id: string;
  userId?: string;
  title: string;
  examTarget: string; // e.g. "JEE Main 2026", "Class 12 CBSE Boards"
  examDate: string; // YYYY-MM-DD
  grade: string; // e.g. "Class 12"
  board: string; // e.g. "CBSE"
  dailyStudyMinutes: number; // e.g. 180 (3 hours)
  preferredTimeOfDay?: 'morning' | 'afternoon' | 'evening' | 'night' | 'flexible';
  weakTopicsSummary?: string;
  subjects: SubjectPlanConfig[];
  tasks: StudyTask[];
  createdAt: number;
  updatedAt: number;
  isActive: boolean;
}

export type PluginVerificationStatus =
  | 'connected'
  | 'disconnected'
  | 'connecting'
  | 'needs_reauth'
  | 'verification_failed'
  | 'connection_expired'
  | 'external_only'
  | 'builtin';

export interface PluginConnectionRecord {
  pluginId: string;
  userId?: string;
  status: PluginVerificationStatus;
  accountLabel?: string;
  keyHint?: string;
  grantedScopes?: string[];
  requestsToday: number;
  requestsTotal: number;
  lastUsedDate?: string;
  lastVerifiedAt?: number;
  lastError?: string;
  updatedAt: number;
}

export interface PendingToolAction {
  id: string;
  pluginId: string;
  pluginName: string;
  actionType:
    | 'gmail_send'
    | 'calendar_create_event'
    | 'drive_create_file'
    | 'docs_create'
    | 'tasks_create'
    | 'chat_post_message'
    | 'uplika_schedule_post'
    | 'dropbox_save_file'
    | 'canva_export_design';
  actionTitle: string;
  targetSummary: string;
  payload: Record<string, string>;
  originalUserPrompt: string;
  createdAt: number;
}

export interface PluginExecutionResult {
  success: boolean;
  pluginId: string;
  summaryMarkdown: string;
  sources?: WebSource[];
  needsAuth?: boolean;
  error?: string;
}

