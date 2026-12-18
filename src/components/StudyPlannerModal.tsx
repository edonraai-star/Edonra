import React, { useState, useEffect } from "react";
import {
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  X,
  Plus,
  Play,
  Edit2,
  Trash2,
  ArrowRight,
  RotateCcw,
  Sparkles,
  BookOpen,
  Check,
} from "lucide-react";
import { StudyPlan, StudyTask, StudyTaskStatus } from "../types";
import {
  getActiveStudyPlan,
  saveStudyPlan,
  deleteStudyPlan,
  getSavedStudyPlans,
  getISODateString,
  addDaysToDate,
  STUDY_PLAN_CHANGE_EVENT,
} from "../utils/studyPlannerService";
import { getStudentProfile } from "../utils/studentContextService";

interface StudyPlannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | null;
  onOpenChatWithPrompt?: (prompt: string) => void;
}

const COMMON_SUBJECTS = [
  "Physics",
  "Chemistry",
  "Mathematics",
  "Biology",
  "English",
  "Computer Science",
  "Economics",
  "Accountancy",
  "History",
];

const DEFAULT_TOPICS_BY_SUBJECT: Record<
  string,
  Array<{ topic: string; task: string }>
> = {
  Physics: [
    { topic: "Current Electricity", task: "Learn Ohm's law, circuits + solve 10 numericals" },
    { topic: "Ray Optics & Optical Instruments", task: "Draw ray diagrams + revise lens formulas" },
    { topic: "Electrostatics & Capacitance", task: "Revise Gauss's law + solve 5 past year questions" },
    { topic: "Magnetism & Magnetic Effects", task: "Understand Biot-Savart law + solenoid concepts" },
  ],
  Chemistry: [
    { topic: "Alcohols, Phenols and Ethers", task: "Revise NCERT reactions + mechanisms" },
    { topic: "Chemical Kinetics", task: "Study rate laws, order of reaction + practice 5 questions" },
    { topic: "Solutions & Colligative Properties", task: "Solve Raoult's law & osmotic pressure problems" },
    { topic: "Coordination Compounds", task: "Learn IUPAC naming + Werner's theory" },
  ],
  Mathematics: [
    { topic: "Definite & Indefinite Integrals", task: "Learn integration by parts + solve 8 problems" },
    { topic: "Matrices and Determinants", task: "Practice inverse matrix + system of linear equations" },
    { topic: "Vectors and 3D Geometry", task: "Understand shortest distance + plane equation formulas" },
    { topic: "Differential Equations", task: "Practice variable separable & linear differential eqns" },
  ],
  Biology: [
    { topic: "Principles of Inheritance and Variation", task: "Read NCERT + revise Mendelian genetics keywords" },
    { topic: "Human Health and Diseases", task: "Revise immunity types + infectious disease chart" },
    { topic: "Biotechnology: Principles & Processes", task: "Study recombinant DNA technology steps" },
    { topic: "Ecosystem & Biodiversity", task: "Memorize food web pyramids + conservation points" },
  ],
  English: [
    { topic: "Reading Comprehension & Passages", task: "Solve 2 unseen reading passages with timed accuracy" },
    { topic: "Writing Skills (Formal Letter & Report)", task: "Write 1 practice formal letter format & sample" },
    { topic: "Literature Key Chapters", task: "Review character sketches & central themes from NCERT" },
  ],
  "Computer Science": [
    { topic: "Python Data Structures & Functions", task: "Write 5 code snippets (lists, dicts, recursion)" },
    { topic: "SQL Queries & Relational Database", task: "Practice SELECT, JOIN, GROUP BY queries" },
    { topic: "Computer Networks & Protocols", task: "Revise OSI model, TCP/IP & topology diagrams" },
  ],
  Economics: [
    { topic: "Macroeconomics: National Income", task: "Practice value-added & expenditure method numericals" },
    { topic: "Money and Banking", task: "Understand CRR, SLR, Repo Rate & credit creation" },
    { topic: "Indian Economic Development", task: "Revise 1991 LPG reforms + key policy milestones" },
  ],
};

export const StudyPlannerModal: React.FC<StudyPlannerModalProps> = ({
  isOpen,
  onClose,
  userId,
  onOpenChatWithPrompt,
}) => {
  const [activePlan, setActivePlan] = useState<StudyPlan | null>(() => getActiveStudyPlan(userId));
  const [isWizardOpen, setIsWizardOpen] = useState(false);

  // 4-Step Wizard State
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [studyGoalTitle, setStudyGoalTitle] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(["Physics", "Chemistry", "Mathematics"]);
  const [customSubjectInput, setCustomSubjectInput] = useState("");
  const [studyHours, setStudyHours] = useState<number>(2); // 1, 2, 3, 4+
  const [targetDuration, setTargetDuration] = useState<"today" | "week" | "exam">("today");

  // Edit Task State
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editTopic, setEditTopic] = useState("");
  const [editDuration, setEditDuration] = useState(45);
  const [editTaskText, setEditTaskText] = useState("");

  useEffect(() => {
    if (isOpen) {
      const plan = getActiveStudyPlan(userId);
      setActivePlan(plan);
      if (!plan) {
        // Automatically start the simple 4-step wizard
        resetWizard();
        setIsWizardOpen(true);
      } else {
        setIsWizardOpen(false);
      }
    }
  }, [isOpen, userId]);

  useEffect(() => {
    const handlePlanChange = () => {
      setActivePlan(getActiveStudyPlan(userId));
    };
    window.addEventListener(STUDY_PLAN_CHANGE_EVENT, handlePlanChange);
    return () => window.removeEventListener(STUDY_PLAN_CHANGE_EVENT, handlePlanChange);
  }, [userId]);

  if (!isOpen) return null;

  const resetWizard = () => {
    const profile = getStudentProfile(userId);
    setStep(1);
    setStudyGoalTitle(profile.targetExam || "Class 12 Board & Exam Prep");
    if (profile.subjects && profile.subjects.length > 0) {
      setSelectedSubjects(profile.subjects.slice(0, 4));
    } else {
      setSelectedSubjects(["Physics", "Chemistry", "Mathematics"]);
    }
    setStudyHours(2);
    setTargetDuration("today");
    setCustomSubjectInput("");
  };

  const handleToggleSubject = (sub: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const handleAddCustomSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const val = customSubjectInput.trim();
    if (!val) return;
    if (!selectedSubjects.includes(val)) {
      setSelectedSubjects((prev) => [...prev, val]);
    }
    setCustomSubjectInput("");
  };

  // Generate clean study plan
  const handleGeneratePlan = async () => {
    const subjectsToUse =
      selectedSubjects.length > 0 ? selectedSubjects : ["Physics", "Chemistry"];
    const goalTitle = studyGoalTitle.trim() || "My Study Plan";
    const dateToday = getISODateString();

    const tasks: StudyTask[] = [];
    const totalMinutes = studyHours * 60;
    const taskDuration = Math.max(30, Math.min(60, Math.floor(totalMinutes / subjectsToUse.length) || 45));

    // Number of days to distribute
    const daysCount = targetDuration === "today" ? 1 : targetDuration === "week" ? 7 : 14;

    let taskIdCounter = 1;
    for (let dayOffset = 0; dayOffset < daysCount; dayOffset++) {
      const taskDate = addDaysToDate(dateToday, dayOffset);

      subjectsToUse.forEach((subject) => {
        const defaultList = DEFAULT_TOPICS_BY_SUBJECT[subject] || [
          { topic: "Chapter Concepts & Notes", task: "Read NCERT & practice 10 questions" },
          { topic: "Formulas & Problem Solving", task: "Solve textbook numericals and revise key terms" },
        ];

        const topicObj = defaultList[(dayOffset + taskIdCounter) % defaultList.length];

        tasks.push({
          id: `task_${Date.now()}_${taskIdCounter++}`,
          subject,
          topic: topicObj.topic,
          durationMinutes: taskDuration,
          type: "learn",
          status: "not_started",
          date: taskDate,
          notes: topicObj.task,
        });
      });
    }

    const newPlan: StudyPlan = {
      id: `plan_${Date.now()}`,
      userId: userId || undefined,
      title: goalTitle,
      examTarget: goalTitle,
      examDate: addDaysToDate(dateToday, daysCount),
      grade: "Class 12",
      board: "CBSE",
      dailyStudyMinutes: studyHours * 60,
      subjects: subjectsToUse.map((name) => ({
        id: `sub_${name}`,
        name,
        topics: [{ id: `top_${name}`, name: "General Syllabus" }],
      })),
      tasks,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isActive: true,
    };

    await saveStudyPlan(newPlan, userId);
    setActivePlan(newPlan);
    setIsWizardOpen(false);
  };

  // Actions on tasks
  const handleToggleTask = async (task: StudyTask) => {
    if (!activePlan) return;
    const nextStatus: StudyTaskStatus =
      task.status === "completed" ? "not_started" : "completed";

    const updatedTasks = activePlan.tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            status: nextStatus,
            completedAt: nextStatus === "completed" ? Date.now() : undefined,
          }
        : t
    );

    const updatedPlan = { ...activePlan, tasks: updatedTasks, updatedAt: Date.now() };
    await saveStudyPlan(updatedPlan, userId);
    setActivePlan(updatedPlan);
  };

  const handleStartTask = (task: StudyTask) => {
    if (!activePlan) return;
    // Mark as in-progress if not completed
    if (task.status !== "completed") {
      const updatedTasks = activePlan.tasks.map((t) =>
        t.id === task.id ? { ...t, status: "in_progress" as StudyTaskStatus } : t
      );
      saveStudyPlan({ ...activePlan, tasks: updatedTasks, updatedAt: Date.now() }, userId);
    }

    if (onOpenChatWithPrompt) {
      onClose();
      onOpenChatWithPrompt(
        `Let's start studying ${task.subject} - "${task.topic}". Task: ${task.notes || "Explain the core concepts and give me 5 practice questions to test my understanding."}`
      );
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!activePlan) return;
    const updatedTasks = activePlan.tasks.filter((t) => t.id !== taskId);
    const updatedPlan = { ...activePlan, tasks: updatedTasks, updatedAt: Date.now() };
    await saveStudyPlan(updatedPlan, userId);
    setActivePlan(updatedPlan);
  };

  const startEditTask = (task: StudyTask) => {
    setEditingTask(task);
    setEditSubject(task.subject);
    setEditTopic(task.topic);
    setEditDuration(task.durationMinutes || 45);
    setEditTaskText(task.notes || "");
  };

  const handleSaveEditTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !editingTask) return;

    const updatedTasks = activePlan.tasks.map((t) =>
      t.id === editingTask.id
        ? {
            ...t,
            subject: editSubject.trim() || t.subject,
            topic: editTopic.trim() || t.topic,
            durationMinutes: editDuration,
            notes: editTaskText.trim(),
          }
        : t
    );

    const updatedPlan = { ...activePlan, tasks: updatedTasks, updatedAt: Date.now() };
    await saveStudyPlan(updatedPlan, userId);
    setActivePlan(updatedPlan);
    setEditingTask(null);
  };

  const handleDeleteCurrentPlan = async () => {
    if (!activePlan) return;
    if (window.confirm("Are you sure you want to delete this study plan?")) {
      await deleteStudyPlan(activePlan.id, userId);
      setActivePlan(null);
      resetWizard();
      setIsWizardOpen(true);
    }
  };

  const totalTasks = activePlan?.tasks.length || 0;
  const completedTasks = activePlan?.tasks.filter((t) => t.status === "completed").length || 0;
  const planProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-3 sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Main Dialog */}
      <div
        id="edonra-study-planner-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-planner-modal-title"
        className="relative z-10 flex h-full max-h-[90vh] w-full max-w-xl flex-col rounded-3xl border border-slate-200/80 bg-white shadow-2xl overflow-hidden animate-fadeIn"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-blue-50/80 px-5 py-4 select-none shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xs">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h2 id="study-planner-modal-title" className="text-base font-bold text-slate-900">
                Study Planner
              </h2>
              <p className="text-xs text-slate-500">
                Simple, personalized study schedule for your daily syllabus
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activePlan && !isWizardOpen && (
              <button
                type="button"
                id="btn-create-new-plan-header"
                onClick={() => {
                  resetWizard();
                  setIsWizardOpen(true);
                }}
                className="flex items-center gap-1 rounded-xl bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Plan</span>
              </button>
            )}

            <button
              type="button"
              id="btn-close-study-planner"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition active:scale-95 touch-manipulation cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ===================== VIEW 1: 4-STEP WIZARD ===================== */}
        {isWizardOpen ? (
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 overscroll-contain">
            {/* Step Indicator */}
            <div className="flex items-center justify-between px-2">
              {[1, 2, 3, 4].map((sNum) => (
                <div key={sNum} className="flex items-center gap-2">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                      step === sNum
                        ? "bg-indigo-600 text-white shadow-xs"
                        : step > sNum
                        ? "bg-indigo-100 text-indigo-700"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {step > sNum ? <Check className="h-3.5 w-3.5" /> : sNum}
                  </div>
                  {sNum < 4 && <div className="h-0.5 w-8 sm:w-16 bg-slate-200" />}
                </div>
              ))}
            </div>

            {/* STEP 1: What do you want to study? */}
            {step === 1 && (
              <div className="space-y-4 animate-fadeIn">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Step 1 of 4
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                    What do you want to study?
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Enter your exam target, goal or focus area
                  </p>
                </div>

                <div>
                  <input
                    type="text"
                    autoFocus
                    value={studyGoalTitle}
                    onChange={(e) => setStudyGoalTitle(e.target.value)}
                    placeholder="e.g. Class 12 CBSE Board Exam Preparation, JEE Revision, Mid-term"
                    className="w-full rounded-2xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 shadow-2xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500">Quick options:</div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      "Class 10/12 Board Exams",
                      "JEE Main & Advanced",
                      "NEET-UG Preparation",
                      "School Term Exam Revision",
                      "Daily Homework & NCERT",
                    ].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setStudyGoalTitle(opt)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          studyGoalTitle === opt
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-semibold"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    disabled={!studyGoalTitle.trim()}
                    className="flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-40 transition"
                  >
                    <span>Next: Select Subjects</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Which subjects? */}
            {step === 2 && (
              <div className="space-y-4 animate-fadeIn">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Step 2 of 4
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">Which subjects?</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Select the subjects you want to include in your plan
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {COMMON_SUBJECTS.map((sub) => {
                    const isSelected = selectedSubjects.includes(sub);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handleToggleSubject(sub)}
                        className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs font-semibold transition ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-50 text-indigo-900 shadow-2xs"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <span>{sub}</span>
                        {isSelected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Add Custom Subject */}
                <form onSubmit={handleAddCustomSubject} className="flex gap-2">
                  <input
                    type="text"
                    value={customSubjectInput}
                    onChange={(e) => setCustomSubjectInput(e.target.value)}
                    placeholder="Add other subject (e.g. Political Science)..."
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!customSubjectInput.trim()}
                    className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                  >
                    Add
                  </button>
                </form>

                <div className="pt-4 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    disabled={selectedSubjects.length === 0}
                    className="flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-40 transition"
                  >
                    <span>Next: Study Time</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: How much time can you study? */}
            {step === 3 && (
              <div className="space-y-4 animate-fadeIn">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Step 3 of 4
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                    How much time can you study?
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Choose your daily comfortable study target
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { hours: 1, label: "1 hour", desc: "Light revision & quick practice" },
                    { hours: 2, label: "2 hours", desc: "Standard balanced daily study" },
                    { hours: 3, label: "3 hours", desc: "Deep concept focus & problem sets" },
                    { hours: 4, label: "4+ hours", desc: "Intensive exam prep & multi-subject" },
                  ].map((option) => {
                    const isSelected = studyHours === option.hours;
                    return (
                      <button
                        key={option.hours}
                        type="button"
                        onClick={() => setStudyHours(option.hours)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-50/80 shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-sm font-bold ${
                              isSelected ? "text-indigo-900" : "text-slate-900"
                            }`}
                          >
                            {option.label}
                          </span>
                          <Clock
                            className={`h-4 w-4 ${
                              isSelected ? "text-indigo-600" : "text-slate-400"
                            }`}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">{option.desc}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-4 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition"
                  >
                    <span>Next: Target Horizon</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Choose your target */}
            {step === 4 && (
              <div className="space-y-4 animate-fadeIn">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                    Step 4 of 4
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                    Choose your target
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Select your schedule timeframe to generate plan
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      id: "today",
                      title: "Today",
                      subtitle: "Create today's focused actionable tasks",
                    },
                    {
                      id: "week",
                      title: "This Week",
                      subtitle: "Structured 7-day milestone syllabus plan",
                    },
                    {
                      id: "exam",
                      title: "Exam Preparation",
                      subtitle: "Complete multi-day chapter coverage and practice",
                    },
                  ].map((item) => {
                    const isSelected = targetDuration === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setTargetDuration(item.id as "today" | "week" | "exam")
                        }
                        className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-50/80 shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div>
                          <span
                            className={`text-sm font-bold ${
                              isSelected ? "text-indigo-900" : "text-slate-900"
                            }`}
                          >
                            {item.title}
                          </span>
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.subtitle}</p>
                        </div>
                        <div
                          className={`h-5 w-5 rounded-full border flex items-center justify-center ${
                            isSelected
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-300"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-4 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleGeneratePlan}
                    className="flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700 transition active:scale-95"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Generate Study Plan</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ===================== VIEW 2: ACTIVE PLAN DASHBOARD ===================== */
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 overscroll-contain">
            {/* Active Plan Overview Card */}
            {activePlan && (
              <div className="flex items-center justify-between rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/60 to-blue-50/60 p-4 shadow-2xs">
                <div>
                  <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wide">
                    {activePlan.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {completedTasks} of {totalTasks} tasks completed ({planProgress}%)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDeleteCurrentPlan}
                    className="flex h-8 items-center gap-1 rounded-xl bg-white/80 px-2.5 text-[11px] font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition shadow-2xs"
                    title="Delete plan"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                </div>
              </div>
            )}

            {/* Edit Task Inline Modal/Form */}
            {editingTask && (
              <form
                onSubmit={handleSaveEditTask}
                className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3 shadow-xs animate-fadeIn"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-900">Edit Study Task</span>
                  <button
                    type="button"
                    onClick={() => setEditingTask(null)}
                    className="text-slate-400 hover:text-slate-600 p-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                      Study Time (min)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={180}
                      step={5}
                      value={editDuration}
                      onChange={(e) => setEditDuration(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                    Chapter / Topic
                  </label>
                  <input
                    type="text"
                    value={editTopic}
                    onChange={(e) => setEditTopic(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                    Task / Action
                  </label>
                  <input
                    type="text"
                    value={editTaskText}
                    onChange={(e) => setEditTaskText(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingTask(null)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            )}

            {/* Generated Plan Tasks List */}
            {activePlan && activePlan.tasks.length > 0 ? (
              <div className="space-y-2.5">
                {activePlan.tasks.map((task) => {
                  const isDone = task.status === "completed";

                  return (
                    <div
                      key={task.id}
                      className={`group rounded-2xl border p-3.5 transition shadow-2xs ${
                        isDone
                          ? "border-emerald-200 bg-emerald-50/30 opacity-75"
                          : "border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        {/* Complete Checkbox */}
                        <button
                          type="button"
                          onClick={() => handleToggleTask(task)}
                          className="mt-0.5 text-slate-300 hover:text-emerald-600 transition shrink-0 cursor-pointer"
                          title={isDone ? "Mark as not completed" : "Mark as completed"}
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 fill-emerald-100" />
                          ) : (
                            <Circle className="h-5 w-5 text-slate-300 hover:text-indigo-600" />
                          )}
                        </button>

                        {/* Content: Subject -> Chapter -> Time -> Small Task */}
                        <div className="min-w-0 flex-1">
                          {/* Subject and Time badges */}
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-indigo-50 border border-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 uppercase tracking-wide">
                              {task.subject}
                            </span>
                            <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                              <Clock className="h-3 w-3 text-slate-400" />
                              {task.durationMinutes || 45} min
                            </span>
                          </div>

                          {/* Chapter / Topic */}
                          <h4
                            className={`text-xs font-bold text-slate-900 mt-1.5 ${
                              isDone ? "line-through text-slate-500" : ""
                            }`}
                          >
                            {task.topic}
                          </h4>

                          {/* Small Task */}
                          {task.notes && (
                            <p className="mt-1 text-[11px] text-slate-600 leading-relaxed font-normal">
                              {task.notes}
                            </p>
                          )}
                        </div>

                        {/* Actions: Start, Edit, Delete */}
                        <div className="flex items-center gap-1 shrink-0">
                          {/* Start button (starts chat with LUNA Z) */}
                          <button
                            type="button"
                            onClick={() => handleStartTask(task)}
                            className="flex items-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-2xs hover:bg-indigo-700 transition active:scale-95 touch-manipulation cursor-pointer"
                            title="Start study session with LUNA Z"
                          >
                            <Play className="h-3 w-3 fill-white" />
                            <span>Start</span>
                          </button>

                          {/* Edit button */}
                          <button
                            type="button"
                            onClick={() => startEditTask(task)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                            title="Edit task"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>

                          {/* Delete button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task.id)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                            title="Delete task"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center select-none text-slate-400">
                <Calendar className="h-10 w-10 text-slate-300 stroke-1 mb-2" />
                <p className="text-xs font-semibold text-slate-700">No study tasks yet</p>
                <button
                  type="button"
                  onClick={() => {
                    resetWizard();
                    setIsWizardOpen(true);
                  }}
                  className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
                >
                  Create Study Plan
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
