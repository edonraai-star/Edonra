import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../firebase";
import { StudentGoal } from "../types";
import { addMemory, isMemoryEnabled } from "./memoryUtils";

export const GOALS_CHANGE_EVENT = "edonra_goals_change";

const getStorageKey = (userId?: string | null): string => {
  return userId ? `edonra_goals_${userId}` : "edonra_goals_guest";
};

const DEFAULT_GOALS: StudentGoal[] = [
  {
    id: "goal-1",
    title: "Score 95%+ in Board / Target Exams",
    description: "Complete all NCERT textbook problems and last 5 years question papers",
    targetDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    progress: 45,
    isCompleted: false,
    createdAt: Date.now() - 5 * 24 * 60 * 60 * 1000,
    updatedAt: Date.now(),
  },
  {
    id: "goal-2",
    title: "Master Physics & Chemistry Formulas",
    description: "Daily 20-minute formula revision and solving 10 practice MCQs",
    targetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    progress: 70,
    isCompleted: false,
    createdAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
    updatedAt: Date.now(),
  },
];

export const getSavedGoals = (userId?: string | null): StudentGoal[] => {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) {
      saveAllGoals(DEFAULT_GOALS, userId);
      return DEFAULT_GOALS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return DEFAULT_GOALS;
  } catch {
    return DEFAULT_GOALS;
  }
};

const saveAllGoals = (goals: StudentGoal[], userId?: string | null) => {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(goals));
    window.dispatchEvent(new CustomEvent(GOALS_CHANGE_EVENT, { detail: { goals } }));
  } catch (e) {
    console.error("Failed to save goals to storage", e);
  }
};

async function syncGoalToFirestore(userId: string, goal: StudentGoal): Promise<void> {
  if (!userId || auth.currentUser?.uid !== userId) return;
  try {
    const goalRef = doc(db, "users", userId, "goals", goal.id);
    await setDoc(
      goalRef,
      {
        ...goal,
        userId,
        updatedAt: Date.now(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("[EDONRA Goals] Firestore sync failed:", err);
  }
}

async function deleteGoalFromFirestore(userId: string, goalId: string): Promise<void> {
  if (!userId || auth.currentUser?.uid !== userId) return;
  try {
    const goalRef = doc(db, "users", userId, "goals", goalId);
    await deleteDoc(goalRef);
  } catch (err) {
    console.warn("[EDONRA Goals] Firestore delete failed:", err);
  }
}

export function subscribeUserGoals(
  userId: string,
  onUpdate: (goals: StudentGoal[]) => void
): () => void {
  if (!userId) return () => {};

  let firestoreUnsubscribe: (() => void) | null = null;

  const authUnsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
    if (firestoreUnsubscribe) {
      firestoreUnsubscribe();
      firestoreUnsubscribe = null;
    }

    if (!firebaseUser || firebaseUser.uid !== userId) {
      return;
    }

    const goalsRef = collection(db, "users", userId, "goals");
    const q = query(goalsRef, orderBy("createdAt", "desc"));

    firestoreUnsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) return;
        const remoteGoals: StudentGoal[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as StudentGoal;
          if (data && data.id && data.title) {
            remoteGoals.push(data);
          }
        });
        if (remoteGoals.length > 0) {
          saveAllGoals(remoteGoals, userId);
          onUpdate(remoteGoals);
        }
      },
      (err) => {
        console.warn("[EDONRA Goals] Subscription warning:", err);
      }
    );
  });

  return () => {
    authUnsubscribe();
    if (firestoreUnsubscribe) {
      firestoreUnsubscribe();
    }
  };
}

export const addGoal = (
  goalData: {
    title: string;
    description?: string;
    targetDate?: string;
    progress?: number;
  },
  userId?: string | null
): StudentGoal => {
  const current = getSavedGoals(userId);
  const newGoal: StudentGoal = {
    id: `goal_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    userId: userId || undefined,
    title: goalData.title.trim(),
    description: goalData.description?.trim() || "",
    targetDate: goalData.targetDate || "",
    progress: Math.min(100, Math.max(0, goalData.progress || 0)),
    isCompleted: (goalData.progress || 0) >= 100,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const updated = [newGoal, ...current];
  saveAllGoals(updated, userId);

  if (userId) {
    syncGoalToFirestore(userId, newGoal);
  }

  // Sync to memory if enabled
  if (isMemoryEnabled(userId)) {
    try {
      addMemory(
        `Academic Goal: ${newGoal.title}${newGoal.targetDate ? ` (Target: ${newGoal.targetDate})` : ""}`,
        "academic_goal",
        userId
      );
    } catch {
      // non-blocking
    }
  }

  return newGoal;
};

export const updateGoal = (
  goalId: string,
  updates: Partial<Omit<StudentGoal, "id" | "createdAt">>,
  userId?: string | null
): StudentGoal | null => {
  const current = getSavedGoals(userId);
  const index = current.findIndex((g) => g.id === goalId);
  if (index === -1) return null;

  const existing = current[index];
  const progress =
    updates.progress !== undefined
      ? Math.min(100, Math.max(0, updates.progress))
      : existing.progress;
  const isCompleted =
    updates.isCompleted !== undefined
      ? updates.isCompleted
      : progress >= 100;

  const updatedGoal: StudentGoal = {
    ...existing,
    ...updates,
    progress,
    isCompleted,
    updatedAt: Date.now(),
  };

  current[index] = updatedGoal;
  saveAllGoals(current, userId);

  if (userId) {
    syncGoalToFirestore(userId, updatedGoal);
  }

  return updatedGoal;
};

export const deleteGoal = (goalId: string, userId?: string | null): boolean => {
  const current = getSavedGoals(userId);
  const filtered = current.filter((g) => g.id !== goalId);
  if (filtered.length === current.length) return false;
  saveAllGoals(filtered, userId);

  if (userId) {
    deleteGoalFromFirestore(userId, goalId);
  }

  return true;
};

export const toggleGoalCompletion = (
  goalId: string,
  userId?: string | null
): StudentGoal | null => {
  const current = getSavedGoals(userId);
  const item = current.find((g) => g.id === goalId);
  if (!item) return null;

  const nextCompleted = !item.isCompleted;
  const nextProgress = nextCompleted ? 100 : item.progress === 100 ? 50 : item.progress;

  return updateGoal(
    goalId,
    {
      isCompleted: nextCompleted,
      progress: nextProgress,
    },
    userId
  );
};
