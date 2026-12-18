import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  X,
  Check,
  BookOpen,
  Target,
  Sparkles,
  Layers,
  HelpCircle,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { StudentProfile } from '../types';
import {
  getStudentProfile,
  saveStudentProfile,
  STUDENT_PROFILE_CHANGE_EVENT,
} from '../utils/studentContextService';

interface StudentProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | null;
  userName?: string;
}

const COMMON_GRADES = [
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'JEE / NEET Aspirant (Dropper)',
  'College / University',
  'Lifelong Learner',
];

const COMMON_BOARDS = [
  'CBSE',
  'ICSE / ISC',
  'State Board (UP / Bihar / Maha / etc.)',
  'IB / Cambridge',
  'College / University',
];

const COMMON_TARGETS = [
  'Board Exams (Class 10/12)',
  'JEE Main & Advanced',
  'NEET-UG',
  'CUET',
  'NDA / Defence Exams',
  'School Term Exams & Concept Mastery',
  'Competitive Coding / Engineering',
];

const POPULAR_SUBJECTS = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'Computer Science',
  'Economics',
  'Accountancy',
  'Business Studies',
  'History',
  'Geography',
  'Political Science',
  'English',
  'Hindi',
];

export const StudentProfileModal: React.FC<StudentProfileModalProps> = React.memo(
  ({ isOpen, onClose, userId, userName }) => {
    const [profile, setProfile] = useState<StudentProfile>(() => getStudentProfile(userId));
    const [customSubjectInput, setCustomSubjectInput] = useState('');
    const [savedSuccess, setSavedSuccess] = useState(false);

    useEffect(() => {
      if (isOpen) {
        setProfile(getStudentProfile(userId));
        setSavedSuccess(false);
      }
    }, [isOpen, userId]);

    if (!isOpen) return null;

    const handleToggleSubject = (subject: string) => {
      setProfile((prev) => {
        const current = prev.subjects || [];
        const exists = current.includes(subject);
        return {
          ...prev,
          subjects: exists ? current.filter((s) => s !== subject) : [...current, subject],
        };
      });
    };

    const handleAddCustomSubject = (e: React.FormEvent) => {
      e.preventDefault();
      const val = customSubjectInput.trim();
      if (!val) return;
      if (!profile.subjects.includes(val)) {
        setProfile((prev) => ({
          ...prev,
          subjects: [...(prev.subjects || []), val],
        }));
      }
      setCustomSubjectInput('');
    };

    const handleSave = () => {
      saveStudentProfile(profile, userId);
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1000);
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-2 sm:p-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-200"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Modal Box */}
        <div
          id="lunaz-student-profile-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-profile-modal-title"
          className="relative z-10 flex h-full max-h-[92vh] w-full max-w-xl flex-col rounded-3xl border border-slate-200/80 bg-white shadow-2xl overflow-hidden animate-fadeIn"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-violet-50/80 px-5 py-4 select-none shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xs">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <h2 id="student-profile-modal-title" className="text-base font-bold text-slate-900">
                  Student & Academic Profile
                </h2>
                <p className="text-xs text-slate-500">
                  Tailor LUNA Z&apos;s explanations, examples, and syllabus level
                </p>
              </div>
            </div>

            <button
              type="button"
              id="btn-close-student-profile"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition active:scale-95 touch-manipulation cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Form Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 overscroll-contain">
            {/* Active Student Info Banner */}
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3.5 flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-600 leading-relaxed">
                <strong className="text-indigo-900 font-semibold">Smart Companion Active:</strong>{' '}
                LUNA Z uses this information to calibrate math formulas, textbook terminology, and exam-oriented tips specifically for you.
              </div>
            </div>

            {/* Field 1: Class / Grade */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                <span>Class / Grade Level</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {COMMON_GRADES.map((grade) => {
                  const isSelected = profile.grade === grade;
                  return (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, grade }))}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition touch-manipulation border ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{grade}</span>
                      {isSelected && <Check className="h-3 w-3 shrink-0 ml-1" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Field 2: Board / Curriculum */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <Layers className="h-3.5 w-3.5 text-indigo-600" />
                <span>Board / Curriculum</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {COMMON_BOARDS.map((board) => {
                  const isSelected = profile.board === board;
                  return (
                    <button
                      key={board}
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, board }))}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition touch-manipulation border ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{board}</span>
                      {isSelected && <Check className="h-3 w-3 shrink-0 ml-1" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Field 3: Target Goal / Exam */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 uppercase tracking-wider">
                <Target className="h-3.5 w-3.5 text-indigo-600" />
                <span>Target Exam / Main Goal</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COMMON_TARGETS.map((target) => {
                  const isSelected = profile.targetExam === target;
                  return (
                    <button
                      key={target}
                      type="button"
                      onClick={() => setProfile((prev) => ({ ...prev, targetExam: target }))}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition touch-manipulation border ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{target}</span>
                      {isSelected && <Check className="h-3 w-3 shrink-0 ml-1" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Field 4: Enrolled Subjects (Multi-select) */}
            <div className="space-y-2">
              <label className="flex items-center justify-between text-xs font-bold text-slate-800 uppercase tracking-wider">
                <span className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Enrolled Subjects</span>
                </span>
                <span className="text-[11px] font-normal text-slate-400 lowercase">
                  ({profile.subjects.length} selected)
                </span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_SUBJECTS.map((sub) => {
                  const active = profile.subjects.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => handleToggleSubject(sub)}
                      className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition touch-manipulation border ${
                        active
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-300 font-bold'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {active ? `✓ ${sub}` : `+ ${sub}`}
                    </button>
                  );
                })}
              </div>

              {/* Custom Subject Input */}
              <form onSubmit={handleAddCustomSubject} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={customSubjectInput}
                  onChange={(e) => setCustomSubjectInput(e.target.value)}
                  placeholder="Add another subject (e.g. Psychology, Bio-tech)..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="submit"
                  disabled={!customSubjectInput.trim()}
                  className="flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-900 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>
            </div>

            {/* Field 5: Current & Weak Topics (Scaffolding) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Current Topics / Chapters
                </label>
                <input
                  type="text"
                  value={profile.currentTopics || ''}
                  onChange={(e) => setProfile((prev) => ({ ...prev, currentTopics: e.target.value }))}
                  placeholder="e.g. Electrochemistry, Integration..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1">
                  <span>Weak / Tricky Topics</span>
                  <HelpCircle className="h-3 w-3 text-amber-500" />
                </label>
                <input
                  type="text"
                  value={profile.weakTopics || ''}
                  onChange={(e) => setProfile((prev) => ({ ...prev, weakTopics: e.target.value }))}
                  placeholder="e.g. Organic mechanisms, Rotational dynamics..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {/* Field 6: Language Preference */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                Explanation Language Preference
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'auto', label: 'Auto (Per Message)', desc: 'Matches what you type' },
                  { id: 'hinglish', label: 'Hinglish', desc: 'Friendly Roman Hindi' },
                  { id: 'english', label: 'English', desc: 'Fluent & Articulate' },
                  { id: 'hindi', label: 'Hindi (हिंदी)', desc: 'Devanagari Script' },
                ].map((lang) => {
                  const active = (profile.studyLanguagePreference || 'auto') === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() =>
                        setProfile((prev) => ({
                          ...prev,
                          studyLanguagePreference: lang.id as any,
                        }))
                      }
                      className={`flex flex-col text-left rounded-xl p-2.5 transition touch-manipulation border ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-xs font-bold">{lang.label}</span>
                      <span className={`text-[10px] mt-0.5 ${active ? 'text-indigo-100' : 'text-slate-400'}`}>
                        {lang.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer Save Area */}
          <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50 px-5 py-3.5 shrink-0 select-none">
            <div className="text-xs text-slate-500">
              {savedSuccess ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-600 font-semibold">
                  <CheckCircle2 className="h-4 w-4" /> Profile saved!
                </span>
              ) : (
                <span>Updates apply immediately to all study chats</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                id="btn-cancel-student-profile"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition active:scale-95 touch-manipulation"
              >
                Cancel
              </button>
              <button
                type="button"
                id="btn-save-student-profile"
                onClick={handleSave}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95 touch-manipulation cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>Save Profile</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
