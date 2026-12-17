import { StudentProfile, StudyModeConfig, StudyModeId } from '../types';

export const STUDENT_PROFILE_STORAGE_KEY = 'edonra_student_profile_v1';
export const STUDENT_PROFILE_CHANGE_EVENT = 'edonra_student_profile_change';

export const STUDY_MODES: StudyModeConfig[] = [
  {
    id: 'ask-doubt',
    label: 'Ask a Doubt',
    shortLabel: 'Ask Doubt',
    iconName: 'HelpCircle',
    description: 'Get instant, step-by-step clarity on any tricky concept, formula, or question.',
    placeholder: 'Paste your question or doubt here (e.g., Why does Lenz\'s law conserve energy?)...',
    promptPrefix: 'I have a study doubt on this topic. Please explain step-by-step with intuitive examples and clear logic:\n\n',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  {
    id: 'explain-topic',
    label: 'Explain a Topic',
    shortLabel: 'Explain',
    iconName: 'BookOpen',
    description: 'Deep, clear conceptual explanation from first principles with real-life analogies.',
    placeholder: 'Enter a topic to master (e.g., Photosynthesis light reactions, Bayes theorem)...',
    promptPrefix: 'Please explain this topic thoroughly for a student. Include core concepts, real-life analogies, and visual/mental models:\n\n',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  },
  {
    id: 'short-notes',
    label: 'Make Short Notes',
    shortLabel: 'Short Notes',
    iconName: 'FileText',
    description: 'Crisp, high-yield bullet notes with key formulas, keywords, and definitions.',
    placeholder: 'Enter a chapter or topic for short notes (e.g., Electrochemistry, French Revolution)...',
    promptPrefix: 'Please create crisp, high-yield Short Notes for quick reading on this topic. Use structured bullet points, bold key terms, and highlighted formulas:\n\n',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  {
    id: 'revision-notes',
    label: 'Make Revision Notes',
    shortLabel: 'Revision',
    iconName: 'BookmarkCheck',
    description: 'Exam-oriented quick revision sheet highlighting common mistakes and mnemonics.',
    placeholder: 'Enter topic for exam revision sheet (e.g., Organic Reaction Mechanisms, Trigonometry)...',
    promptPrefix: 'Please create an Exam Revision Sheet for this topic. Include: 1) Must-know concepts, 2) Key formulas & definitions, 3) Common exam pitfalls to avoid, and 4) Fast memory mnemonics:\n\n',
    badgeColor: 'bg-teal-50 text-teal-700 border-teal-200/80',
  },
  {
    id: 'generate-mcqs',
    label: 'Generate MCQs',
    shortLabel: 'MCQs',
    iconName: 'CheckSquare',
    description: 'Multiple choice questions with 4 options, difficulty levels, and detailed explanations.',
    placeholder: 'Enter topic for MCQs (e.g., Kinematics, Indian Constitution, Periodic Table)...',
    promptPrefix: 'Please generate 5 high-quality Multiple Choice Questions (MCQs) for this topic with 4 options (A, B, C, D) for each. Provide detailed answer keys and step-by-step reasoning at the bottom:\n\n',
    badgeColor: 'bg-violet-50 text-violet-700 border-violet-200/80',
  },
  {
    id: 'practice-questions',
    label: 'Generate Practice Questions',
    shortLabel: 'Practice Qs',
    iconName: 'PenTool',
    description: 'Subjective numericals, conceptual questions, and reasoning problems with hints.',
    placeholder: 'Enter topic for practice questions (e.g., Work Energy Theorem, Calculus Maxima-Minima)...',
    promptPrefix: 'Please generate 4-5 practice questions of varying difficulty (Basic, Intermediate, Advanced) on this topic. Include hints and step-by-step model solutions:\n\n',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200/80',
  },
  {
    id: 'quiz-me',
    label: 'Quiz Me',
    shortLabel: 'Quiz Me',
    iconName: 'Zap',
    description: 'Interactive test format to test recall and retention with immediate feedback.',
    placeholder: 'Enter topic you want to be quizzed on (e.g., Cell Division, Newton\'s Laws)...',
    promptPrefix: 'Quiz me on this topic! Give me an engaging interactive quiz to test my understanding, asking questions that test real comprehension:\n\n',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200/80',
  },
  {
    id: 'summarize',
    label: 'Summarize',
    shortLabel: 'Summarize',
    iconName: 'AlignLeft',
    description: 'Distill lengthy chapters, complex articles, or textbook passages into key takeaways.',
    placeholder: 'Paste notes, text, or enter chapter name to summarize...',
    promptPrefix: 'Please provide a clear, concise, and structured summary of the following text/topic with top takeaways and key conclusions:\n\n',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
  {
    id: 'study-plan',
    label: 'Make a Study Plan',
    shortLabel: 'Study Plan',
    iconName: 'Calendar',
    description: 'Structured daily or weekly roadmap with milestone breakdown and revision slots.',
    placeholder: 'Enter your subject, remaining days, and target goals (e.g., Cover Class 12 Physics Optics in 5 days)...',
    promptPrefix: 'Please create a practical, realistic, and motivating Day-by-Day Study Plan for this student goal. Include time blocks, active recall slots, and buffer time:\n\n',
    badgeColor: 'bg-orange-50 text-orange-700 border-orange-200/80',
  },
  {
    id: 'explain-beginner',
    label: 'Explain Like I\'m a Beginner',
    shortLabel: 'ELI5 / Beginner',
    iconName: 'Sparkles',
    description: 'Zero-jargon explanation using familiar everyday comparisons that anyone can grasp.',
    placeholder: 'Enter any complex topic (e.g., Quantum Entanglement, Machine Learning, Inflation)...',
    promptPrefix: 'Explain this topic like I am a complete beginner with zero prior background. Use simple everyday language, vivid relatable metaphors, and avoid heavy jargon:\n\n',
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
];

const DEFAULT_PROFILE: StudentProfile = {
  grade: 'Class 12',
  board: 'CBSE',
  targetExam: 'Board Exams & Competitive Tests',
  subjects: ['Physics', 'Chemistry', 'Mathematics'],
  currentTopics: '',
  weakTopics: '',
  studyLanguagePreference: 'auto',
};

/**
 * Get current student profile from storage
 */
export function getStudentProfile(userId?: string | null): StudentProfile {
  try {
    const key = userId ? `${STUDENT_PROFILE_STORAGE_KEY}_${userId}` : STUDENT_PROFILE_STORAGE_KEY;
    const raw = localStorage.getItem(key);
    if (!raw) {
      // Check legacy/fallback key
      const fallback = localStorage.getItem(STUDENT_PROFILE_STORAGE_KEY);
      if (fallback) {
        return { ...DEFAULT_PROFILE, ...JSON.parse(fallback) };
      }
      return DEFAULT_PROFILE;
    }
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch (e) {
    console.error('Failed to load student profile:', e);
    return DEFAULT_PROFILE;
  }
}

/**
 * Save student profile to storage
 */
export function saveStudentProfile(profile: StudentProfile, userId?: string | null): void {
  try {
    const updated = { ...profile, updatedAt: Date.now() };
    const key = userId ? `${STUDENT_PROFILE_STORAGE_KEY}_${userId}` : STUDENT_PROFILE_STORAGE_KEY;
    localStorage.setItem(key, JSON.stringify(updated));
    // Also mirror to global key for seamless anonymous/fallback access
    localStorage.setItem(STUDENT_PROFILE_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent(STUDENT_PROFILE_CHANGE_EVENT, { detail: updated }));
  } catch (e) {
    console.error('Failed to save student profile:', e);
  }
}

/**
 * Build student context summary for system instructions
 */
export function formatStudentContextForPrompt(profile?: StudentProfile | null): string {
  if (!profile) return '';

  const details: string[] = [];
  if (profile.grade) details.push(`- Grade/Level: ${profile.grade}`);
  if (profile.board) details.push(`- Board/System: ${profile.board}`);
  if (profile.targetExam) details.push(`- Target Exam/Goal: ${profile.targetExam}`);
  if (profile.subjects && profile.subjects.length > 0) details.push(`- Enrolled Subjects: ${profile.subjects.join(', ')}`);
  if (profile.currentTopics) details.push(`- Currently Studying Topics: ${profile.currentTopics}`);
  if (profile.weakTopics) details.push(`- Areas Needing Special Care / Weak Topics: ${profile.weakTopics}`);
  if (profile.studyLanguagePreference && profile.studyLanguagePreference !== 'auto') {
    details.push(`- Preferred Teaching Language: ${profile.studyLanguagePreference}`);
  }

  if (details.length === 0) return '';

  return `\n\n[Active Student Context & Academic Profile]:
${details.join('\n')}

STUDENT-TAILORED TEACHING INSTRUCTIONS:
- Tailor depth, terminology, and syllabus standards to the student's Grade (${profile.grade || 'Student'}) and Board/Exam (${profile.board || profile.targetExam || 'General'}).
- If the question touches their weak topics (${profile.weakTopics || 'any challenging concept'}), break it down with extra patience, intuition, and step-by-step clarity.
- Keep tone encouraging, supportive, and motivating like a dedicated study partner.`;
}
