import {
  StudyPlan,
  StudyTask,
  StudyTaskStatus,
  StudyTaskType,
  SubjectPlanConfig,
  TopicConfig,
} from '../types';
import { db, auth } from '../firebase';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { getSavedMemories } from './memoryUtils';
import { getStudentProfile } from './studentContextService';

export const STUDY_PLANS_STORAGE_KEY = 'edonra_study_plans_v1';
export const STUDY_PLAN_CHANGE_EVENT = 'edonra_study_plan_change';

// Helper to format ISO date string YYYY-MM-DD
export function getISODateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return getISODateString(date);
}

// Subject color mapping
export const SUBJECT_COLORS: Record<string, { bg: string; text: string; border: string; badge: string }> = {
  Physics: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-800' },
  Chemistry: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-800' },
  Mathematics: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', badge: 'bg-purple-100 text-purple-800' },
  Maths: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', badge: 'bg-purple-100 text-purple-800' },
  Biology: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', badge: 'bg-teal-100 text-teal-800' },
  English: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', badge: 'bg-amber-100 text-amber-800' },
  'Computer Science': { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', badge: 'bg-indigo-100 text-indigo-800' },
  Default: { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200', badge: 'bg-slate-100 text-slate-800' },
};

export function getSubjectColor(subject: string) {
  return SUBJECT_COLORS[subject] || SUBJECT_COLORS.Default;
}

/**
 * Get all saved study plans from local cache
 */
export function getSavedStudyPlans(userId?: string | null): StudyPlan[] {
  try {
    const key = userId ? `${STUDY_PLANS_STORAGE_KEY}_${userId}` : STUDY_PLANS_STORAGE_KEY;
    const raw = localStorage.getItem(key);
    if (!raw) {
      if (!userId) {
        const fallback = localStorage.getItem(STUDENT_SAMPLE_PLAN_KEY);
        if (fallback) return JSON.parse(fallback);
      }
      return [];
    }
    const plans = JSON.parse(raw);
    return Array.isArray(plans) ? plans : [];
  } catch (e) {
    console.error('Failed to load study plans:', e);
    return [];
  }
}

const STUDENT_SAMPLE_PLAN_KEY = 'edonra_sample_plan_seed';

/**
 * Get currently active study plan
 */
export function getActiveStudyPlan(userId?: string | null): StudyPlan | null {
  const plans = getSavedStudyPlans(userId);
  if (plans.length === 0) return null;
  const active = plans.find((p) => p.isActive);
  return active || plans[0] || null;
}

function sanitizeStudyPlanForFirestore(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeStudyPlanForFirestore);
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = sanitizeStudyPlanForFirestore(value);
    }
  }
  return clean;
}

/**
 * Save / update a study plan in both local storage and Firestore
 */
export async function saveStudyPlan(plan: StudyPlan, userId?: string | null): Promise<void> {
  try {
    const now = Date.now();
    const targetUid = userId || auth.currentUser?.uid || undefined;
    const updatedPlan: StudyPlan = {
      ...plan,
      userId: targetUid,
      updatedAt: now,
    };

    // 1. Update local cache
    const key = userId ? `${STUDY_PLANS_STORAGE_KEY}_${userId}` : STUDY_PLANS_STORAGE_KEY;
    const existing = getSavedStudyPlans(userId);
    const index = existing.findIndex((p) => p.id === updatedPlan.id);
    let newPlans: StudyPlan[];

    if (index >= 0) {
      newPlans = existing.map((p) => (p.id === updatedPlan.id ? updatedPlan : p));
    } else {
      // If marking new plan as active, deactivate other plans
      if (updatedPlan.isActive) {
        newPlans = existing.map((p) => ({ ...p, isActive: false })).concat(updatedPlan);
      } else {
        newPlans = [...existing, updatedPlan];
      }
    }

    localStorage.setItem(key, JSON.stringify(newPlans));
    // Dispatch local event for instant UI responsiveness
    window.dispatchEvent(new CustomEvent(STUDY_PLAN_CHANGE_EVENT, { detail: updatedPlan }));

    // 2. Persist to Firestore if user is authenticated and verified
    if (targetUid && auth.currentUser && auth.currentUser.uid === targetUid) {
      const planRef = doc(db, 'users', targetUid, 'study_plans', updatedPlan.id);
      const sanitized = sanitizeStudyPlanForFirestore({
        ...updatedPlan,
        userId: targetUid,
        title: String(updatedPlan.title || 'Study Plan').slice(0, 300),
      });
      await setDoc(planRef, sanitized, { merge: true });
    }
  } catch (error) {
    console.warn('Study plan saved locally (cloud sync skipped):', error);
  }
}

/**
 * Delete a study plan
 */
export async function deleteStudyPlan(planId: string, userId?: string | null): Promise<void> {
  try {
    const key = userId ? `${STUDY_PLANS_STORAGE_KEY}_${userId}` : STUDY_PLANS_STORAGE_KEY;
    const existing = getSavedStudyPlans(userId);
    const filtered = existing.filter((p) => p.id !== planId);
    if (filtered.length > 0 && !filtered.some((p) => p.isActive)) {
      filtered[0].isActive = true;
    }
    localStorage.setItem(key, JSON.stringify(filtered));
    window.dispatchEvent(new CustomEvent(STUDY_PLAN_CHANGE_EVENT));

    const targetUid = userId || auth.currentUser?.uid;
    if (targetUid && auth.currentUser && auth.currentUser.uid === targetUid) {
      const planRef = doc(db, 'users', targetUid, 'study_plans', planId);
      await deleteDoc(planRef);
    }
  } catch (error) {
    console.warn('Failed to delete study plan from cloud:', error);
  }
}

/**
 * Realtime Firestore subscriber for study plans
 */
export function subscribeUserStudyPlans(
  userId: string,
  onUpdate: (plans: StudyPlan[]) => void
): () => void {
  if (!userId) {
    onUpdate(getSavedStudyPlans(null));
    return () => {};
  }

  onUpdate(getSavedStudyPlans(userId));

  let snapshotUnsubscribe: (() => void) | null = null;
  let isDisposed = false;

  const attachSnapshotListener = () => {
    if (isDisposed || snapshotUnsubscribe) return;
    if (!auth.currentUser || auth.currentUser.uid !== userId) return;

    try {
      const plansRef = collection(db, 'users', userId, 'study_plans');
      snapshotUnsubscribe = onSnapshot(
        plansRef,
        (snapshot) => {
          const plans: StudyPlan[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as StudyPlan;
            if (data && data.id) {
              plans.push(data);
            }
          });

          if (plans.length > 0) {
            const key = `${STUDY_PLANS_STORAGE_KEY}_${userId}`;
            localStorage.setItem(key, JSON.stringify(plans));
            onUpdate(plans);
          } else {
            const cached = getSavedStudyPlans(userId);
            if (cached.length > 0) {
              cached.forEach((p) => saveStudyPlan(p, userId));
              onUpdate(cached);
            } else {
              onUpdate([]);
            }
          }
        },
        (error) => {
          console.warn('Firestore study plans subscription using local cache:', error);
          onUpdate(getSavedStudyPlans(userId));
        }
      );
    } catch (error) {
      console.warn('Failed to setup study plan subscription:', error);
      onUpdate(getSavedStudyPlans(userId));
    }
  };

  if (auth.currentUser && auth.currentUser.uid === userId) {
    attachSnapshotListener();
  }

  const authUnsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
    if (isDisposed) return;
    if (firebaseUser && firebaseUser.uid === userId) {
      attachSnapshotListener();
    } else if (snapshotUnsubscribe) {
      snapshotUnsubscribe();
      snapshotUnsubscribe = null;
    }
  });

  return () => {
    isDisposed = true;
    authUnsubscribe();
    if (snapshotUnsubscribe) {
      snapshotUnsubscribe();
      snapshotUnsubscribe = null;
    }
  };
}

/**
 * Intelligent Generation of a balanced, spaced-revision study plan
 * Integrates with EDONRA Memory for weak topics and student preferences!
 */
export interface GeneratePlanOptions {
  examTarget: string; // e.g. "JEE Main 2026", "CBSE 12th Board"
  examDate: string; // YYYY-MM-DD
  grade: string; // "Class 12"
  board: string; // "CBSE"
  subjects: Array<{
    name: string;
    topics: string[];
    isWeak?: boolean;
  }>;
  dailyStudyMinutes: number; // e.g. 180
  preferredTimeOfDay?: 'morning' | 'afternoon' | 'evening' | 'night' | 'flexible';
  optionalWeakTopics?: string;
  userId?: string | null;
}

export function generatePersonalStudyPlan(options: GeneratePlanOptions): StudyPlan {
  const todayStr = getISODateString();
  const memories = getSavedMemories(options.userId);
  const studentProfile = getStudentProfile(options.userId);

  // 1. Detect weak subjects & topics from EDONRA Memory
  const weakSubjectsFromMemory = new Set<string>();
  const weakTopicsFromMemory = new Set<string>();

  memories.forEach((m) => {
    const text = (m.information || m.text || '').toLowerCase();
    if (m.category === 'weak_subject' || m.category === 'weak_topic') {
      options.subjects.forEach((s) => {
        if (text.includes(s.name.toLowerCase())) {
          weakSubjectsFromMemory.add(s.name.toLowerCase());
        }
        s.topics.forEach((t) => {
          if (text.includes(t.toLowerCase())) {
            weakTopicsFromMemory.add(t.toLowerCase());
          }
        });
      });
    }
  });

  // Also parse optional weak topics string
  const customWeakList = (options.optionalWeakTopics || studentProfile.weakTopics || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const isTopicWeak = (subjectName: string, topicName: string, subjectIsWeakFlag?: boolean): boolean => {
    if (subjectIsWeakFlag) return true;
    if (weakSubjectsFromMemory.has(subjectName.toLowerCase())) return true;
    if (weakTopicsFromMemory.has(topicName.toLowerCase())) return true;
    if (customWeakList.some((w) => topicName.toLowerCase().includes(w) || w.includes(topicName.toLowerCase()))) {
      return true;
    }
    return false;
  };

  // 2. Prepare structured subject configs
  const structuredSubjects: SubjectPlanConfig[] = options.subjects.map((sub, sIdx) => {
    const isWeakSub = sub.isWeak || weakSubjectsFromMemory.has(sub.name.toLowerCase());
    const colors = ['indigo', 'emerald', 'purple', 'amber', 'rose', 'teal', 'blue'];
    const color = colors[sIdx % colors.length];

    const topicConfigs: TopicConfig[] = sub.topics.map((tName, tIdx) => ({
      id: `top_${sIdx}_${tIdx}_${Date.now().toString(36)}`,
      name: tName.trim(),
      isWeak: isTopicWeak(sub.name, tName, isWeakSub),
      estimatedHours: isTopicWeak(sub.name, tName, isWeakSub) ? 3 : 2,
    }));

    return {
      id: `sub_${sIdx}_${Date.now().toString(36)}`,
      name: sub.name.trim(),
      isWeak: isWeakSub,
      color,
      topics: topicConfigs,
    };
  });

  // 3. Calculate time horizon (days between today and exam date)
  const examDateObj = new Date(options.examDate);
  const todayObj = new Date(todayStr);
  const diffTime = examDateObj.getTime() - todayObj.getTime();
  const availableDays = Math.max(7, Math.min(365, Math.ceil(diffTime / (1000 * 60 * 60 * 24))));

  // 4. Generate Spaced Revision Tasks Schedule
  // We schedule in a balanced round-robin manner respecting dailyStudyMinutes
  const tasks: StudyTask[] = [];
  const dailyCapacityMinutes = Math.max(60, options.dailyStudyMinutes || 180);

  // Standard session duration: 45 or 60 mins (weak topics get 60 mins, normal get 45)
  // Each day has an accumulated minutes tracker
  const dayMinutesUsage: Record<string, number> = {};

  const getAvailableSlotDate = (preferredDayOffset: number, duration: number): string => {
    let dayOffset = preferredDayOffset;
    while (dayOffset < availableDays) {
      const dateStr = addDaysToDate(todayStr, dayOffset);
      const used = dayMinutesUsage[dateStr] || 0;
      if (used + duration <= dailyCapacityMinutes) {
        dayMinutesUsage[dateStr] = used + duration;
        return dateStr;
      }
      dayOffset++;
    }
    // If all full, place on the day with minimum load
    let minDay = preferredDayOffset;
    let minLoad = Infinity;
    for (let i = preferredDayOffset; i < Math.min(preferredDayOffset + 14, availableDays); i++) {
      const dStr = addDaysToDate(todayStr, i);
      const load = dayMinutesUsage[dStr] || 0;
      if (load < minLoad) {
        minLoad = load;
        minDay = i;
      }
    }
    const finalDate = addDaysToDate(todayStr, minDay);
    dayMinutesUsage[finalDate] = (dayMinutesUsage[finalDate] || 0) + duration;
    return finalDate;
  };

  // Generate learning journey for each topic:
  // Step 1: Initial Learn (Day T)
  // Step 2: Spaced Recall / Short Revision (Day T + 2)
  // Step 3: Practice & Problem Solving (Day T + 5)
  // Step 4: Revision Test & Retention (Day T + 12)
  let currentTopicOffset = 0;

  // Flatten topics with priority given to weak topics first or alternating
  const allTopicItems: Array<{ subject: SubjectPlanConfig; topic: TopicConfig }> = [];
  structuredSubjects.forEach((sub) => {
    sub.topics.forEach((top) => {
      allTopicItems.push({ subject: sub, topic: top });
    });
  });

  // Sort: Put weak topics in high priority slots
  allTopicItems.sort((a, b) => {
    if (a.topic.isWeak && !b.topic.isWeak) return -1;
    if (!a.topic.isWeak && b.topic.isWeak) return 1;
    return 0;
  });

  allTopicItems.forEach((item, index) => {
    const isWeak = item.topic.isWeak || item.subject.isWeak;
    const learnDuration = isWeak ? 60 : 45;
    const practiceDuration = isWeak ? 60 : 45;
    const revisionDuration = 30;
    const testDuration = isWeak ? 45 : 30;

    // Stagger start dates so subjects interleave
    const startDayOffset = Math.floor((index / allTopicItems.length) * (availableDays * 0.55));
    currentTopicOffset = Math.max(currentTopicOffset, startDayOffset);

    // 1. Initial Learning Task
    const learnDate = getAvailableSlotDate(currentTopicOffset, learnDuration);
    tasks.push({
      id: `task_${tasks.length}_${Date.now().toString(36)}`,
      subject: item.subject.name,
      topic: item.topic.name,
      durationMinutes: learnDuration,
      type: 'learn',
      status: 'not_started',
      date: learnDate,
      isWeakTopic: isWeak,
      revisionStep: 1,
      notes: isWeak
        ? '⚡ High-Priority Concept Master: Read theory carefully, note down formulas & clear doubts with EDONRA.'
        : 'Core Theory & Concept Understanding: Read notes, grasp fundamentals.',
    });

    // 2. Short Revision (Spaced day + 2)
    const revDayOffset = Math.min(availableDays - 1, startDayOffset + 2);
    const revDate = getAvailableSlotDate(revDayOffset, revisionDuration);
    tasks.push({
      id: `task_${tasks.length}_${Date.now().toString(36)}`,
      subject: item.subject.name,
      topic: item.topic.name,
      durationMinutes: revisionDuration,
      type: 'revision',
      status: 'not_started',
      date: revDate,
      isWeakTopic: isWeak,
      revisionStep: 2,
      notes: 'Active Recall Revision: Review formulas, key definitions and common mistakes without opening textbook.',
    });

    // 3. Problem Solving & Practice Questions (Spaced day + 5)
    const practiceDayOffset = Math.min(availableDays - 1, startDayOffset + 5);
    const practiceDate = getAvailableSlotDate(practiceDayOffset, practiceDuration);
    tasks.push({
      id: `task_${tasks.length}_${Date.now().toString(36)}`,
      subject: item.subject.name,
      topic: item.topic.name,
      durationMinutes: practiceDuration,
      type: 'practice',
      status: 'not_started',
      date: practiceDate,
      isWeakTopic: isWeak,
      revisionStep: 3,
      notes: isWeak
        ? 'Extra Practice numericals & PYQs. Ask EDONRA to generate practice questions with step-by-step solutions.'
        : 'Solve chapter numericals, PYQs, and application questions.',
    });

    // 4. Test & Deep Recall (Spaced day + 12)
    if (availableDays > 14) {
      const testDayOffset = Math.min(availableDays - 1, startDayOffset + 12);
      const testDate = getAvailableSlotDate(testDayOffset, testDuration);
      tasks.push({
        id: `task_${tasks.length}_${Date.now().toString(36)}`,
        subject: item.subject.name,
        topic: item.topic.name,
        durationMinutes: testDuration,
        type: 'test',
        status: 'not_started',
        date: testDate,
        isWeakTopic: isWeak,
        revisionStep: 4,
        notes: 'Retention Quiz / Mock Test: Test timed problem solving speed and recall accuracy.',
      });
    }

    currentTopicOffset += 1;
  });

  // Sort all generated tasks chronologically by date
  tasks.sort((a, b) => a.date.localeCompare(b.date));

  const planId = `plan_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
  const title = `${options.examTarget} Study Plan`;

  const newPlan: StudyPlan = {
    id: planId,
    userId: options.userId || undefined,
    title,
    examTarget: options.examTarget,
    examDate: options.examDate,
    grade: options.grade || 'Class 12',
    board: options.board || 'CBSE',
    dailyStudyMinutes: dailyCapacityMinutes,
    preferredTimeOfDay: options.preferredTimeOfDay || 'evening',
    weakTopicsSummary: customWeakList.join(', '),
    subjects: structuredSubjects,
    tasks,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isActive: true,
  };

  return newPlan;
}

/**
 * Update task status (Not Started, In Progress, Completed)
 */
export async function updateTaskStatus(
  planId: string,
  taskId: string,
  status: StudyTaskStatus,
  userId?: string | null
): Promise<StudyPlan | null> {
  const plan = getActiveStudyPlan(userId);
  if (!plan || plan.id !== planId) return null;

  const updatedTasks = plan.tasks.map((t) => {
    if (t.id === taskId) {
      return {
        ...t,
        status,
        completedAt: status === 'completed' ? Date.now() : undefined,
      };
    }
    return t;
  });

  const updatedPlan: StudyPlan = {
    ...plan,
    tasks: updatedTasks,
    updatedAt: Date.now(),
  };

  await saveStudyPlan(updatedPlan, userId);
  return updatedPlan;
}

/**
 * Automatic Adjustment: Reschedule uncompleted/missed tasks from past dates
 * Moves missed topics into future available slots without overloading daily hours.
 */
export async function rescheduleMissedTasks(
  planId: string,
  userId?: string | null
): Promise<{ updatedPlan: StudyPlan; rescheduledCount: number }> {
  const plan = getActiveStudyPlan(userId);
  if (!plan || plan.id !== planId) {
    throw new Error('Study plan not found');
  }

  const todayStr = getISODateString();
  let rescheduledCount = 0;

  // Find missed tasks (date < today and not completed)
  const missedTasks: StudyTask[] = [];
  const futureOrCompletedTasks: StudyTask[] = [];

  plan.tasks.forEach((task) => {
    if (task.date < todayStr && task.status !== 'completed') {
      missedTasks.push(task);
    } else {
      futureOrCompletedTasks.push(task);
    }
  });

  if (missedTasks.length === 0) {
    return { updatedPlan: plan, rescheduledCount: 0 };
  }

  // Calculate day-by-day load starting from today
  const dailyCapacity = plan.dailyStudyMinutes || 180;
  const dayMinutes: Record<string, number> = {};

  futureOrCompletedTasks.forEach((t) => {
    if (t.date >= todayStr) {
      dayMinutes[t.date] = (dayMinutes[t.date] || 0) + (t.durationMinutes || 45);
    }
  });

  // Place missed tasks into upcoming available days
  const rescheduledTasks: StudyTask[] = [];

  missedTasks.forEach((task) => {
    let dayOffset = 0;
    let targetDate = todayStr;
    const taskDuration = task.durationMinutes || 45;

    while (dayOffset < 90) {
      const candidateDate = addDaysToDate(todayStr, dayOffset);
      const used = dayMinutes[candidateDate] || 0;
      if (used + taskDuration <= dailyCapacity) {
        targetDate = candidateDate;
        dayMinutes[candidateDate] = used + taskDuration;
        break;
      }
      dayOffset++;
    }

    rescheduledTasks.push({
      ...task,
      rescheduledFromDate: task.date,
      date: targetDate,
      status: 'not_started',
      notes: `${task.notes ? task.notes + ' • ' : ''}Rescheduled from ${task.date}`,
    });
    rescheduledCount++;
  });

  const finalTasks = [...futureOrCompletedTasks, ...rescheduledTasks];
  finalTasks.sort((a, b) => a.date.localeCompare(b.date));

  const updatedPlan: StudyPlan = {
    ...plan,
    tasks: finalTasks,
    updatedAt: Date.now(),
  };

  await saveStudyPlan(updatedPlan, userId);
  return { updatedPlan, rescheduledCount };
}

/**
 * Move a single task to a specific date (e.g. "Move Chemistry to tomorrow")
 */
export async function moveTaskToDate(
  planId: string,
  taskId: string,
  targetDate: string,
  userId?: string | null
): Promise<StudyPlan | null> {
  const plan = getActiveStudyPlan(userId);
  if (!plan || plan.id !== planId) return null;

  const updatedTasks = plan.tasks.map((t) => {
    if (t.id === taskId) {
      return {
        ...t,
        rescheduledFromDate: t.date,
        date: targetDate,
        notes: `${t.notes ? t.notes + ' • ' : ''}Moved to ${targetDate}`,
      };
    }
    return t;
  });

  updatedTasks.sort((a, b) => a.date.localeCompare(b.date));

  const updatedPlan: StudyPlan = {
    ...plan,
    tasks: updatedTasks,
    updatedAt: Date.now(),
  };

  await saveStudyPlan(updatedPlan, userId);
  return updatedPlan;
}

/**
 * Adjust available study time for today
 */
export async function adjustTodayStudyHours(
  planId: string,
  hoursAvailable: number,
  userId?: string | null
): Promise<StudyPlan | null> {
  const plan = getActiveStudyPlan(userId);
  if (!plan || plan.id !== planId) return null;

  const todayStr = getISODateString();
  const maxTodayMinutes = Math.max(30, Math.round(hoursAvailable * 60));

  // Find today's tasks
  const todayTasks = plan.tasks.filter((t) => t.date === todayStr);
  const otherTasks = plan.tasks.filter((t) => t.date !== todayStr);

  let accumulated = 0;
  const keptToday: StudyTask[] = [];
  const shiftedTomorrow: StudyTask[] = [];

  todayTasks.forEach((t) => {
    if (t.status === 'completed') {
      keptToday.push(t);
      accumulated += t.durationMinutes || 45;
    } else if (accumulated + (t.durationMinutes || 45) <= maxTodayMinutes) {
      keptToday.push(t);
      accumulated += t.durationMinutes || 45;
    } else {
      // Shift overflow to tomorrow
      shiftedTomorrow.push({
        ...t,
        date: addDaysToDate(todayStr, 1),
        rescheduledFromDate: todayStr,
        notes: `${t.notes ? t.notes + ' • ' : ''}Adjusted to tomorrow due to today's ${hoursAvailable}h time limit`,
      });
    }
  });

  const allTasks = [...otherTasks, ...keptToday, ...shiftedTomorrow];
  allTasks.sort((a, b) => a.date.localeCompare(b.date));

  const updatedPlan: StudyPlan = {
    ...plan,
    tasks: allTasks,
    updatedAt: Date.now(),
  };

  await saveStudyPlan(updatedPlan, userId);
  return updatedPlan;
}

/**
 * Calculate Today's Stats & Summary
 */
export function getTodayPlannerStats(plan: StudyPlan | null) {
  if (!plan || !Array.isArray(plan.tasks)) {
    return {
      todayDate: getISODateString(),
      todayTasks: [],
      completedCount: 0,
      totalCount: 0,
      remainingCount: 0,
      plannedMinutes: 0,
      completedMinutes: 0,
      progressPercentage: 0,
      missedCount: 0,
    };
  }

  const todayStr = getISODateString();
  const todayTasks = plan.tasks.filter((t) => t.date === todayStr);
  const completedToday = todayTasks.filter((t) => t.status === 'completed');
  const missedTasks = plan.tasks.filter((t) => t.date < todayStr && t.status !== 'completed');

  const plannedMinutes = todayTasks.reduce((acc, t) => acc + (t.durationMinutes || 45), 0);
  const completedMinutes = completedToday.reduce((acc, t) => acc + (t.durationMinutes || 45), 0);

  const totalCount = todayTasks.length;
  const completedCount = completedToday.length;
  const remainingCount = totalCount - completedCount;
  const progressPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    todayDate: todayStr,
    todayTasks,
    completedCount,
    totalCount,
    remainingCount,
    plannedMinutes,
    completedMinutes,
    progressPercentage,
    missedCount: missedTasks.length,
  };
}

/**
 * Calculate Overall Plan Progress & Subject Progress
 */
export function getOverallPlanStats(plan: StudyPlan | null) {
  if (!plan || !Array.isArray(plan.tasks) || plan.tasks.length === 0) {
    return {
      totalTasks: 0,
      completedTasks: 0,
      remainingTasks: 0,
      overallPercentage: 0,
      totalStudyMinutes: 0,
      completedStudyMinutes: 0,
      subjectProgress: [],
    };
  }

  const totalTasks = plan.tasks.length;
  const completedTasks = plan.tasks.filter((t) => t.status === 'completed').length;
  const remainingTasks = totalTasks - completedTasks;
  const overallPercentage = Math.round((completedTasks / totalTasks) * 100);

  const totalStudyMinutes = plan.tasks.reduce((acc, t) => acc + (t.durationMinutes || 45), 0);
  const completedStudyMinutes = plan.tasks
    .filter((t) => t.status === 'completed')
    .reduce((acc, t) => acc + (t.durationMinutes || 45), 0);

  // Subject-wise breakdown
  const subjectMap: Record<string, { total: number; completed: number; color?: string }> = {};

  plan.subjects.forEach((sub) => {
    subjectMap[sub.name] = { total: 0, completed: 0, color: sub.color };
  });

  plan.tasks.forEach((t) => {
    if (!subjectMap[t.subject]) {
      subjectMap[t.subject] = { total: 0, completed: 0 };
    }
    subjectMap[t.subject].total += 1;
    if (t.status === 'completed') {
      subjectMap[t.subject].completed += 1;
    }
  });

  const subjectProgress = Object.entries(subjectMap).map(([name, data]) => ({
    name,
    total: data.total,
    completed: data.completed,
    percentage: data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0,
    color: data.color || 'indigo',
  }));

  return {
    totalTasks,
    completedTasks,
    remainingTasks,
    overallPercentage,
    totalStudyMinutes,
    completedStudyMinutes,
    subjectProgress,
  };
}

/**
 * Handle Planner Chat Commands (e.g. "I have only 2 hours today", "Move Chemistry to tomorrow", "Missed Physics")
 */
export async function processPlannerChatIntent(
  userText: string,
  userId?: string | null
): Promise<{ executed: boolean; message?: string } | null> {
  const plan = getActiveStudyPlan(userId);
  if (!plan) return null;

  const lower = userText.toLowerCase().trim();
  const todayStr = getISODateString();

  // 1. "I have only X hours today" / "Aaj sirf X ghante hai"
  const hoursMatch = lower.match(/(?:only|have|sirf|bas)\s*(\d+(?:\.\d+)?)\s*(?:hours|hour|hrs|hr|ghante|ghanta)\s*(?:today|aaj)?/i) ||
                     lower.match(/(?:today|aaj)\s*(?:only|sirf|bas)\s*(\d+(?:\.\d+)?)\s*(?:hours|hour|hrs|hr|ghante|ghanta)/i);

  if (hoursMatch && (lower.includes('today') || lower.includes('aaj') || lower.includes('have') || lower.includes('sirf'))) {
    const hours = parseFloat(hoursMatch[1]);
    if (hours > 0 && hours <= 24) {
      await adjustTodayStudyHours(plan.id, hours, userId);
      return {
        executed: true,
        message: `I have adjusted today's study plan to ${hours} hours. Overloaded topics have been smoothly rebalanced into tomorrow's schedule so you don't feel overwhelmed! 📅✨`,
      };
    }
  }

  // 2. "Move today's [Subject] to tomorrow" / "Move [Subject] to tomorrow"
  const moveMatch = lower.match(/move\s+(?:today'?s\s+)?([a-zA-Z\s]+?)\s+(?:task\s+)?to\s+tomorrow/i) ||
                    lower.match(/(?:aaj\s+ka\s+)?([a-zA-Z\s]+?)\s+(?:task\s+)?kal\s+(?:shift|move|karo)/i);

  if (moveMatch) {
    const subjectQuery = moveMatch[1].trim().toLowerCase();
    const todayTasks = plan.tasks.filter((t) => t.date === todayStr);
    const targetTask = todayTasks.find(
      (t) => t.subject.toLowerCase().includes(subjectQuery) || t.topic.toLowerCase().includes(subjectQuery)
    );

    if (targetTask) {
      const tomorrowStr = addDaysToDate(todayStr, 1);
      await moveTaskToDate(plan.id, targetTask.id, tomorrowStr, userId);
      return {
        executed: true,
        message: `Moved your **${targetTask.subject}: ${targetTask.topic}** task to tomorrow (${tomorrowStr}). Your daily schedule is updated! 🎯`,
      };
    }
  }

  // 3. "Today I couldn't complete [Subject]" / "Missed my tasks" / "Rebalance missed tasks"
  if (
    lower.includes("couldn't complete") ||
    lower.includes('could not complete') ||
    lower.includes('missed') ||
    lower.includes('chhoot gaya') ||
    lower.includes('nahi ho paya') ||
    lower.includes('rebalance') ||
    lower.includes('reschedule')
  ) {
    const res = await rescheduleMissedTasks(plan.id, userId);
    if (res.rescheduledCount > 0) {
      return {
        executed: true,
        message: `I noticed ${res.rescheduledCount} unfinished study topic(s) and automatically rebalanced them across upcoming study days without overloading your daily hours! 🚀`,
      };
    }
  }

  return null;
}
