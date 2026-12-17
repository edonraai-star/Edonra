import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { db, auth } from "../firebase";
import { MemoryItem, MemoryCategory, MemoryProposal } from "../types";
import { handleFirestoreError, OperationType } from "./historyService";

export const STORAGE_MEMORIES_BASE_KEY = "edonra_memories_v2";
export const STORAGE_MEMORY_ENABLED_BASE_KEY = "edonra_memory_enabled_v2";

// Custom event to notify components when memories change
export const MEMORY_CHANGE_EVENT = "edonra_memory_updated";

/**
 * Returns isolated storage key based on authenticated user UID.
 */
export function getStorageMemoriesKey(userId?: string | null): string {
  return userId ? `${STORAGE_MEMORIES_BASE_KEY}_uid_${userId}` : `${STORAGE_MEMORIES_BASE_KEY}_guest`;
}

export function getStorageMemoryEnabledKey(userId?: string | null): string {
  return userId ? `${STORAGE_MEMORY_ENABLED_BASE_KEY}_uid_${userId}` : `${STORAGE_MEMORY_ENABLED_BASE_KEY}_guest`;
}

/**
 * Strict Privacy & Security Guard:
 * Checks whether a text contains sensitive credentials like passwords, API keys, 
 * credit card numbers, CVVs, SSNs, private tokens, personal phone numbers, etc.
 */
export function isSensitiveInfo(text: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();

  // 1. Password / Secret keywords with values
  const sensitiveKeywords = [
    /\bpassword\b/i,
    /\bpasswd\b/i,
    /\bpin\s*(code)?\s*[:=]/i,
    /\bsecret\s*(key)?\s*[:=]/i,
    /\bprivate\s*key\b/i,
    /\bapi[_\s-]?key\s*[:=]/i,
    /\bauth[_\s-]?token\s*[:=]/i,
    /\bbearer\s+[a-zA-Z0-9_\-\.]{15,}/i,
    /\bcvv\b/i,
    /\bcvc\b/i,
    /\bssn\b/i,
    /\bsocial\s*security\b/i,
    /\bcredit\s*card\s*number\b/i,
    /\bdebit\s*card\s*number\b/i,
    /\bbank\s*account\s*(number)?\s*[:=]/i,
  ];

  for (const regex of sensitiveKeywords) {
    if (regex.test(text)) return true;
  }

  // 2. API key patterns (e.g. sk-..., AIzaSy..., ghp_..., etc.)
  const apiKeyPatterns = [
    /\bsk-[a-zA-Z0-9]{20,}\b/,
    /\bAIzaSy[a-zA-Z0-9_\-]{30,}\b/,
    /\bghp_[a-zA-Z0-9]{20,}\b/,
    /\beyJ[a-zA-Z0-9_\-]{20,}\.eyJ[a-zA-Z0-9_\-]{20,}\b/, // JWT tokens
  ];

  for (const regex of apiKeyPatterns) {
    if (regex.test(text)) return true;
  }

  // 3. Credit card numbers pattern (13-19 digits with optional spaces or dashes)
  const creditCardPattern = /\b(?:\d{4}[ -]?){3}\d{4}\b|\b\d{15,16}\b/;
  if (creditCardPattern.test(text.replace(/\s+/g, " "))) {
    if (lower.includes("card") || lower.includes("visa") || lower.includes("mastercard") || lower.includes("amex")) {
      return true;
    }
  }

  return false;
}

/**
 * Strips undefined properties and cleans objects before writing to Firestore
 */
function sanitizeMemoryForFirestore(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== "object") return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeMemoryForFirestore);
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = sanitizeMemoryForFirestore(value);
    }
  }
  return clean;
}

/**
 * Retrieves all saved memories for a specific user from local cached storage.
 */
export function getSavedMemories(userId?: string | null): MemoryItem[] {
  try {
    const activeUserId = userId !== undefined ? userId : auth.currentUser?.uid;
    const key = getStorageMemoriesKey(activeUserId);
    const raw = localStorage.getItem(key);
    if (!raw) {
      if (!activeUserId) {
        const oldRaw = localStorage.getItem("aido_persistent_memories_v1");
        if (oldRaw) {
          const parsedOld = JSON.parse(oldRaw);
          if (Array.isArray(parsedOld)) {
            return parsedOld.map(normalizeMemoryItem);
          }
        }
      }
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeMemoryItem).sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  } catch (err) {
    console.error("[EDONRA Memory] Failed to load memories from storage:", err);
    return [];
  }
}

/**
 * Normalizes legacy memory objects to latest MemoryItem structure
 */
function normalizeMemoryItem(m: any): MemoryItem {
  const factText = String(m.information || m.text || "").trim();
  const id = String(m.id || m.memoryId || `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`);
  return {
    id,
    memoryId: id,
    userId: m.userId || undefined,
    category: (m.category || "general") as MemoryCategory,
    information: factText,
    text: factText,
    createdAt: Number(m.createdAt) || Date.now(),
    updatedAt: Number(m.updatedAt) || Number(m.createdAt) || Date.now(),
    autoDetected: Boolean(m.autoDetected),
  };
}

/**
 * Saves memory array to local cache storage and fires notification event.
 */
export function saveMemories(memories: MemoryItem[], userId?: string | null): void {
  try {
    const activeUserId = userId !== undefined ? userId : auth.currentUser?.uid;
    const key = getStorageMemoriesKey(activeUserId);
    localStorage.setItem(key, JSON.stringify(memories));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(MEMORY_CHANGE_EVENT, { detail: { memories, userId: activeUserId } }));
    }
  } catch (err) {
    console.error("[EDONRA Memory] Failed to save memories to cache:", err);
  }
}

/**
 * Checks if memory system is enabled for a specific user.
 */
export function isMemoryEnabled(userId?: string | null): boolean {
  try {
    const activeUserId = userId !== undefined ? userId : auth.currentUser?.uid;
    const key = getStorageMemoryEnabledKey(activeUserId);
    const saved = localStorage.getItem(key);
    if (saved === null) {
      const oldSaved = localStorage.getItem("aido_memory_enabled_v1");
      return oldSaved === null ? true : oldSaved === "true";
    }
    return saved === "true";
  } catch {
    return true;
  }
}

/**
 * Updates memory system enabled status for a user.
 */
export function setMemoryEnabledStatus(enabled: boolean, userId?: string | null): void {
  try {
    const activeUserId = userId !== undefined ? userId : auth.currentUser?.uid;
    const key = getStorageMemoryEnabledKey(activeUserId);
    localStorage.setItem(key, String(enabled));
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(MEMORY_CHANGE_EVENT, { detail: { enabled, userId: activeUserId } }));
    }
  } catch (err) {
    console.error("[EDONRA Memory] Failed to save memory toggle:", err);
  }
}

/**
 * Subscribes to real-time EDONRA memories in Firestore for the currently signed-in user.
 * Waits until Firebase Auth confirms the active user UID before attaching onSnapshot.
 */
export function subscribeUserMemories(
  userId: string,
  onUpdate: (memories: MemoryItem[]) => void,
  onError?: (err: any) => void
): () => void {
  if (!userId) {
    onUpdate(getSavedMemories(null));
    return () => {};
  }

  onUpdate(getSavedMemories(userId));

  const path = `users/${userId}/memory`;
  let snapshotUnsubscribe: (() => void) | null = null;
  let isDisposed = false;

  const attachSnapshotListener = () => {
    if (isDisposed || snapshotUnsubscribe) return;
    if (!auth.currentUser || auth.currentUser.uid !== userId) return;

    try {
      const memoriesCol = collection(db, "users", userId, "memory");
      const q = query(memoriesCol);

      snapshotUnsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: MemoryItem[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data && (!data.userId || data.userId === userId)) {
              list.push(
                normalizeMemoryItem({
                  ...data,
                  id: docSnap.id,
                  memoryId: docSnap.id,
                  userId,
                })
              );
            }
          });

          list.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
          saveMemories(list, userId);
          onUpdate(list);
        },
        (error) => {
          const errMsg = error instanceof Error ? error.message : String(error);
          if (errMsg.toLowerCase().includes("missing or insufficient permissions")) {
            console.warn(`[EDONRA Memory] Using local memory cache for ${path}.`);
            onUpdate(getSavedMemories(userId));
            return;
          }
          handleFirestoreError(error, OperationType.LIST, path);
          onError?.(error);
        }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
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
 * Saves a single memory item to Firestore under users/{userId}/memory/{memoryId}
 */
export async function saveUserMemoryToFirestore(userId: string, memory: MemoryItem): Promise<void> {
  if (!userId || !memory.id) return;
  if (!auth.currentUser || auth.currentUser.uid !== userId) return;

  const path = `users/${userId}/memory/${memory.id}`;

  try {
    const memRef = doc(db, "users", userId, "memory", memory.id);
    const factText = String(memory.information || memory.text || "").slice(0, 600);
    const payload = sanitizeMemoryForFirestore({
      id: String(memory.id).slice(0, 128),
      memoryId: String(memory.id).slice(0, 128),
      userId: userId,
      category: String(memory.category || "general").slice(0, 64),
      information: factText,
      text: factText,
      createdAt: Number(memory.createdAt) || Date.now(),
      updatedAt: Number(memory.updatedAt) || Date.now(),
      autoDetected: Boolean(memory.autoDetected),
    });

    await setDoc(memRef, payload, { merge: true });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    if (errMsg.toLowerCase().includes("missing or insufficient permissions")) {
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Deletes a memory item from Firestore under users/{userId}/memory/{memoryId}
 */
export async function deleteUserMemoryFromFirestore(userId: string, memoryId: string): Promise<void> {
  if (!userId || !memoryId) return;
  if (!auth.currentUser || auth.currentUser.uid !== userId) return;

  const path = `users/${userId}/memory/${memoryId}`;

  try {
    const memRef = doc(db, "users", userId, "memory", memoryId);
    await deleteDoc(memRef);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    if (errMsg.toLowerCase().includes("missing or insufficient permissions")) {
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Clears all memories for a user from Firestore
 */
export async function clearAllUserMemoriesFromFirestore(userId: string, memories: MemoryItem[]): Promise<void> {
  if (!userId) return;
  try {
    await Promise.all(
      memories.map((m) => {
        const memRef = doc(db, "users", userId, "memory", m.id);
        return deleteDoc(memRef).catch((e) => console.warn(`Failed to delete memory ${m.id}:`, e));
      })
    );
  } catch (err) {
    console.error("[EDONRA Memory] Failed to batch clear memories from Firestore:", err);
  }
}

/**
 * Checks if a new memory contradicts or supersedes an outdated existing memory
 * (e.g., updated Target Exam, updated Class/Grade, updated explanation style,
 * or a topic transitioning from "Currently studying: X" to "Completed topic: X").
 */
function findOutdatedOrContradictoryMemory(
  newText: string,
  newCategory: MemoryCategory,
  existingMemories: MemoryItem[]
): MemoryItem | null {
  const lowerNew = newText.toLowerCase().trim();

  // 1. Check singleton prefix keys (Target Exam:, Student:, Preferred explanation style:, Name:)
  const prefixMatch = lowerNew.match(/^(target exam|student|preferred explanation style|name|my name is)\s*[:=]?/i);
  if (prefixMatch) {
    const prefix = prefixMatch[1].toLowerCase();
    const found = existingMemories.find((m) => {
      const mText = (m.information || m.text || "").toLowerCase();
      return mText.startsWith(prefix);
    });
    if (found) return found;
  }

  // 2. If completing a topic ("Completed topic: Electrostatics"), check if there is an outdated "Currently studying: Electrostatics"
  if (newCategory === "completed_topic" || lowerNew.startsWith("completed topic:")) {
    const topicName = lowerNew.replace(/^completed\s+topic\s*:\s*/i, "").trim();
    if (topicName.length >= 3) {
      const studyingMatch = existingMemories.find((m) => {
        const mText = (m.information || m.text || "").toLowerCase();
        return (
          (m.category === "studying_topic" || mText.startsWith("currently studying:")) &&
          mText.includes(topicName)
        );
      });
      if (studyingMatch) return studyingMatch;
    }
  }

  // 3. If strong_subject ("Strong subject: Physics") contradicts "Weak subject: Physics" (or vice versa)
  if (newCategory === "strong_subject" || newCategory === "weak_subject") {
    const subjectName = lowerNew.replace(/^(strong|weak)\s+subject\s*:\s*/i, "").trim();
    if (subjectName.length >= 3) {
      const oppositeCategory = newCategory === "strong_subject" ? "weak_subject" : "strong_subject";
      const contradiction = existingMemories.find((m) => {
        const mText = (m.information || m.text || "").toLowerCase();
        return m.category === oppositeCategory && mText.includes(subjectName);
      });
      if (contradiction) return contradiction;
    }
  }

  return null;
}

/**
 * Adds a new memory item if non-sensitive and not duplicate.
 * Automatically updates outdated/contradictory memories instead of duplicating.
 */
export function addMemory(
  text: string,
  category: MemoryCategory = "general",
  userId?: string | null,
  autoDetected: boolean = false
): { success: boolean; memory?: MemoryItem; updatedExisting?: boolean; reason?: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { success: false, reason: "Memory text cannot be empty." };
  }

  if (isSensitiveInfo(trimmed)) {
    return {
      success: false,
      reason: "For security and privacy, EDONRA cannot store passwords, API keys, auth tokens, or payment details.",
    };
  }

  const activeUserId = userId !== undefined ? userId : auth.currentUser?.uid;
  const existing = getSavedMemories(activeUserId);

  // Check for exact duplicate
  const isDuplicate = existing.some(
    (m) => (m.information || m.text || "").toLowerCase().trim() === trimmed.toLowerCase()
  );

  if (isDuplicate) {
    return { success: false, reason: "This memory is already saved." };
  }

  // Check if this updates/replaces an outdated or contradictory memory
  const outdated = findOutdatedOrContradictoryMemory(trimmed, category, existing);
  if (outdated) {
    const updatedMemory: MemoryItem = {
      ...outdated,
      category,
      information: trimmed,
      text: trimmed,
      updatedAt: Date.now(),
      autoDetected,
    };
    const updatedList = existing.map((m) => (m.id === outdated.id ? updatedMemory : m));
    saveMemories(updatedList, activeUserId);

    if (activeUserId) {
      saveUserMemoryToFirestore(activeUserId, updatedMemory).catch((err) => {
        console.warn("[EDONRA Memory] Firestore memory update failed:", err);
      });
    }

    return { success: true, memory: updatedMemory, updatedExisting: true };
  }

  const newId = "mem_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
  const newMemory: MemoryItem = {
    id: newId,
    memoryId: newId,
    userId: activeUserId || undefined,
    category,
    information: trimmed,
    text: trimmed,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    autoDetected,
  };

  const updated = [newMemory, ...existing];
  saveMemories(updated, activeUserId);

  if (activeUserId) {
    saveUserMemoryToFirestore(activeUserId, newMemory).catch((err) => {
      console.warn("[EDONRA Memory] Firestore memory sync failed (continuing locally):", err);
    });
  }

  return { success: true, memory: newMemory };
}

/**
 * Updates/edits an existing memory item by ID and syncs with Firestore.
 */
export function updateMemory(
  id: string,
  newText: string,
  newCategory?: MemoryCategory,
  userId?: string | null
): { success: boolean; memory?: MemoryItem; reason?: string } {
  const trimmed = newText.trim();
  if (!trimmed) {
    return { success: false, reason: "Memory text cannot be empty." };
  }
  if (isSensitiveInfo(trimmed)) {
    return {
      success: false,
      reason: "Cannot store passwords, API keys, auth tokens, or payment details.",
    };
  }

  const activeUserId = userId !== undefined ? userId : auth.currentUser?.uid;
  const existing = getSavedMemories(activeUserId);
  const target = existing.find((m) => m.id === id);
  if (!target) {
    return { success: false, reason: "Memory not found." };
  }

  const updatedItem: MemoryItem = {
    ...target,
    category: newCategory || target.category,
    information: trimmed,
    text: trimmed,
    updatedAt: Date.now(),
    autoDetected: false,
  };

  const updatedList = existing.map((m) => (m.id === id ? updatedItem : m));
  saveMemories(updatedList, activeUserId);

  if (activeUserId) {
    saveUserMemoryToFirestore(activeUserId, updatedItem).catch((err) => {
      console.warn(`[EDONRA Memory] Failed to update memory ${id} in Firestore:`, err);
    });
  }

  return { success: true, memory: updatedItem };
}

/**
 * Retrieves the most relevant memories for the current user query + core profile memories
 * so EDONRA never dumps unrelated facts into the prompt.
 */
export function getRelevantMemoriesForQuery(
  queryText: string,
  allMemories: MemoryItem[],
  maxItems: number = 15
): MemoryItem[] {
  if (!Array.isArray(allMemories) || allMemories.length === 0) return [];
  if (allMemories.length <= maxItems) return allMemories;

  const queryTokens = (queryText || "")
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  // Core categories that always provide essential persona/profile context
  const alwaysIncludeCategories = new Set<string>([
    "student_profile",
    "name",
    "academic_goal",
    "study_preference",
    "learning_preference",
    "personal_preference",
    "frequent_instruction",
    "learning_style",
    "communication",
  ]);

  const scored = allMemories.map((mem) => {
    let score = 0;
    const textLower = (mem.information || mem.text || "").toLowerCase();

    if (alwaysIncludeCategories.has(mem.category)) {
      score += 10;
    }
    if (mem.category === "weak_subject" || mem.category === "weak_topic") {
      score += 5;
    }
    if (mem.category === "ongoing_project" || mem.category === "studying_topic") {
      score += 4;
    }

    for (const token of queryTokens) {
      if (textLower.includes(token)) {
        score += 8;
      }
    }

    // Recency bonus
    const ageHours = Math.max(1, (Date.now() - (mem.updatedAt || mem.createdAt || 0)) / (1000 * 3600));
    score += Math.min(3, 24 / ageHours);

    return { mem, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxItems).map((item) => item.mem);
}

/**
 * Deletes an individual memory by ID.
 */
export function deleteMemory(id: string, userId?: string | null): boolean {
  const activeUserId = userId !== undefined ? userId : auth.currentUser?.uid;
  const existing = getSavedMemories(activeUserId);
  const filtered = existing.filter((m) => m.id !== id);

  if (filtered.length !== existing.length) {
    saveMemories(filtered, activeUserId);
    if (activeUserId) {
      deleteUserMemoryFromFirestore(activeUserId, id).catch((err) => {
        console.warn(`[EDONRA Memory] Failed to delete memory ${id} from Firestore:`, err);
      });
    }
    return true;
  }
  return false;
}

/**
 * Clears all saved memories for the user.
 */
export function clearAllMemories(userId?: string | null): void {
  const activeUserId = userId !== undefined ? userId : auth.currentUser?.uid;
  const existing = getSavedMemories(activeUserId);
  saveMemories([], activeUserId);

  if (activeUserId && existing.length > 0) {
    clearAllUserMemoriesFromFirestore(activeUserId, existing).catch((err) => {
      console.warn("[EDONRA Memory] Failed to clear memories from Firestore:", err);
    });
  }
}

/**
 * Categorizes a memory string based on content analysis.
 */
export function categorizeMemory(text: string): MemoryCategory {
  const lower = text.toLowerCase();

  if (
    lower.includes("weak subject") ||
    lower.includes("difficult") ||
    lower.includes("tough") ||
    lower.includes("hard subject") ||
    lower.includes("samajh nahi aata") ||
    lower.includes("weak in physics") ||
    lower.includes("weak in chemistry") ||
    lower.includes("weak in maths")
  ) {
    return "weak_subject";
  }

  if (
    lower.includes("strong subject") ||
    lower.includes("favourite subject") ||
    lower.includes("favorite subject") ||
    lower.includes("achha lagta hai") ||
    lower.includes("mastered") ||
    lower.includes("best subject")
  ) {
    return "strong_subject";
  }

  if (
    lower.includes("weak topic") ||
    lower.includes("weak chapter") ||
    lower.includes("struggling with") ||
    lower.includes("problem in")
  ) {
    return "weak_topic";
  }

  if (
    lower.includes("completed") ||
    lower.includes("finished") ||
    lower.includes("complete kar liya") ||
    lower.includes("khatam kar liya")
  ) {
    return "completed_topic";
  }

  if (
    lower.includes("currently studying") ||
    lower.includes("studying") ||
    lower.includes("padh raha") ||
    lower.includes("padh rahi") ||
    lower.includes("current chapter")
  ) {
    return "studying_topic";
  }

  if (
    lower.includes("revision") ||
    lower.includes("revise karna") ||
    lower.includes("need to revise") ||
    lower.includes("revision needed")
  ) {
    return "revision_topic";
  }

  if (
    lower.includes("project") ||
    lower.includes("building") ||
    lower.includes("assignment") ||
    lower.includes("thesis")
  ) {
    return "ongoing_project";
  }

  if (
    lower.includes("always ") ||
    lower.includes("never ") ||
    lower.includes("instruction:") ||
    lower.includes("format:")
  ) {
    return "frequent_instruction";
  }

  if (
    lower.includes("class") ||
    lower.includes("grade") ||
    lower.includes("cbse") ||
    lower.includes("icse") ||
    lower.includes("board") ||
    lower.includes("student of")
  ) {
    return "student_profile";
  }

  if (
    lower.includes("jee") ||
    lower.includes("neet") ||
    lower.includes("cuet") ||
    lower.includes("upsc") ||
    lower.includes("target exam") ||
    lower.includes("boards 2026") ||
    lower.includes("exam in") ||
    lower.includes("academic goal") ||
    lower.includes("score 95") ||
    lower.includes("crack")
  ) {
    return "academic_goal";
  }

  if (
    lower.includes("hinglish") ||
    lower.includes("hindi") ||
    lower.includes("english") ||
    lower.includes("explanation style") ||
    lower.includes("step by step") ||
    lower.includes("analogy") ||
    lower.includes("short notes") ||
    lower.includes("bullet points")
  ) {
    return "learning_preference";
  }

  if (
    lower.includes("my name is") ||
    lower.includes("call me") ||
    lower.includes("naam hai") ||
    lower.includes("name:")
  ) {
    return "name";
  }

  if (
    lower.includes("prefer") ||
    lower.includes("like") ||
    lower.includes("pasand")
  ) {
    return "personal_preference";
  }

  return "general";
}

/**
 * Formats a clean category label and badge style for UI display.
 */
export function getCategoryMetadata(category: MemoryCategory): {
  label: string;
  badgeClass: string;
  iconName: string;
} {
  switch (category) {
    case "weak_subject":
      return {
        label: "Weak Subject",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        iconName: "AlertTriangle",
      };
    case "strong_subject":
      return {
        label: "Strong Subject",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        iconName: "Award",
      };
    case "weak_topic":
      return {
        label: "Weak Topic",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
        iconName: "HelpCircle",
      };
    case "studying_topic":
    case "study_progress":
      return {
        label: category === "study_progress" ? "Study Progress" : "Currently Studying",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
        iconName: "BookOpen",
      };
    case "completed_topic":
      return {
        label: "Completed",
        badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
        iconName: "CheckCircle2",
      };
    case "revision_topic":
      return {
        label: "Needs Revision",
        badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
        iconName: "RotateCcw",
      };
    case "ongoing_project":
      return {
        label: "Ongoing Project",
        badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
        iconName: "Folder",
      };
    case "frequent_instruction":
      return {
        label: "Custom Instruction",
        badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
        iconName: "Sliders",
      };
    case "conversation_context":
      return {
        label: "Conversation Context",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        iconName: "MessageSquare",
      };
    case "student_profile":
      return {
        label: "Student Profile",
        badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
        iconName: "GraduationCap",
      };
    case "academic_goal":
      return {
        label: "Academic Goal",
        badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
        iconName: "Target",
      };
    case "study_preference":
    case "learning_preference":
      return {
        label: "Learning Preference",
        badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
        iconName: "Sparkles",
      };
    case "learning_style":
      return {
        label: "Learning Style",
        badgeClass: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
        iconName: "Lightbulb",
      };
    case "name":
      return {
        label: "Profile / Name",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
        iconName: "User",
      };
    case "communication":
      return {
        label: "Language & Tone",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        iconName: "MessageSquare",
      };
    case "preference":
    case "personal_preference":
      return {
        label: "Personal Preference",
        badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
        iconName: "Sliders",
      };
    default:
      return {
        label: "General Study Fact",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        iconName: "Brain",
      };
  }
}

/**
 * Detects high-confidence study facts in conversational student queries for automatic saving.
 */
export function detectAutomaticStudyMemory(userInput: string): { fact: string; category: MemoryCategory } | null {
  if (!userInput) return null;
  const trimmed = userInput.trim();
  if (trimmed.length < 5 || trimmed.length > 200 || isSensitiveInfo(trimmed)) return null;

  // 1. Weak Subject / Topic statements
  const weakSubjectRegexes = [
    /(?:mujhe|meri|mera)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+)?)\s+(?:bahut\s+)?(?:difficult|tough|hard|samajh\s+nahi\s+aati|samajh\s+nahi\s+aata|weak)\s+(?:lagti|lagta|hai)/i,
    /(?:i\s+find|i\s+am\s+weak\s+in|struggling\s+with|difficulty\s+in)\s+([a-zA-Z\s]+?)(?:\s+difficult|\s+tough|\s+hard|[.,]|$)/i,
    /weak\s+subject\s*[:=]\s*([a-zA-Z\s]+)/i,
  ];

  for (const regex of weakSubjectRegexes) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      const subject = match[1].trim();
      if (subject.length >= 3 && subject.length <= 40 && !isQuestion(trimmed)) {
        return {
          fact: `Weak subject: ${capitalizeWords(subject)}`,
          category: "weak_subject",
        };
      }
    }
  }

  // 2. Language & Explanation Style preferences
  const explanationStyleRegexes = [
    /(?:mujhe\s+)?explanations?\s+(?:in\s+)?(hinglish|hindi|english)\s+(?:me|mein)?\s+(?:samajhna\s+)?(?:easy|achha|pasand|better)\s+lagta\s+hai/i,
    /(?:i\s+prefer|i\s+understand\s+better\s+in)\s+(hinglish|hindi|english|step-by-step|bullet\s+points|analogies)(?:\s+explanations?)?/i,
    /preferred\s+(?:explanation\s+)?style\s*[:=]\s*([a-zA-Z\s]+)/i,
  ];

  for (const regex of explanationStyleRegexes) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      const style = match[1].trim();
      if (style.length >= 3 && style.length <= 40 && !isQuestion(trimmed)) {
        return {
          fact: `Preferred explanation style: ${capitalizeWords(style)}`,
          category: "learning_preference",
        };
      }
    }
  }

  // 3. Currently Studying topic
  const studyingRegexes = [
    /(?:currently\s+studying|studying\s+chapter|currently\s+reading)\s*[:=]?\s*([a-zA-Z0-9\s&]+?)(?:[.,]|$)/i,
    /(?:aaj\s+kal|abhi)\s+([a-zA-Z0-9\s&]+?)\s+(?:chapter|topic)?\s*padh\s+(?:raha|rahi)\s+hu/i,
  ];

  for (const regex of studyingRegexes) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      const topic = match[1].trim();
      if (topic.length >= 3 && topic.length <= 50 && !isQuestion(trimmed)) {
        return {
          fact: `Currently studying: ${capitalizeWords(topic)}`,
          category: "studying_topic",
        };
      }
    }
  }

  // 4. Completed topic
  const completedRegexes = [
    /(?:maine|humne)\s+([a-zA-Z0-9\s&]+?)\s+(?:chapter|topic)?\s*complete\s+kar\s+liya/i,
    /(?:i\s+have\s+completed|finished\s+studying)\s+([a-zA-Z0-9\s&]+?)(?:[.,]|$)/i,
  ];

  for (const regex of completedRegexes) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      const topic = match[1].trim();
      if (topic.length >= 3 && topic.length <= 50 && !isQuestion(trimmed)) {
        return {
          fact: `Completed topic: ${capitalizeWords(topic)}`,
          category: "completed_topic",
        };
      }
    }
  }

  // 5. Revision topic
  const revisionRegexes = [
    /([a-zA-Z0-9\s&]+?)\s+(?:chapter|topic)?\s*revise\s+karna\s+hai/i,
    /(?:i\s+need\s+to\s+revise|revision\s+needed\s+for)\s+([a-zA-Z0-9\s&]+?)(?:[.,]|$)/i,
  ];

  for (const regex of revisionRegexes) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      const topic = match[1].trim();
      if (topic.length >= 3 && topic.length <= 50 && !isQuestion(trimmed)) {
        return {
          fact: `Needs revision: ${capitalizeWords(topic)}`,
          category: "revision_topic",
        };
      }
    }
  }

  // 6. Student Profile (Class / Board / Target Exam)
  const profileRegex = /(?:main|i\s+am\s+in)\s+(class\s+\d{1,2}(?:\s+(?:cbse|icse|state\s+board))?|undergraduate)/i;
  const profileMatch = trimmed.match(profileRegex);
  if (profileMatch && profileMatch[1] && !isQuestion(trimmed)) {
    return {
      fact: `Student: ${capitalizeWords(profileMatch[1].trim())}`,
      category: "student_profile",
    };
  }

  // 7. Target Exam
  const examRegex = /(?:target\s+exam|preparing\s+for|aiming\s+for|target\s+mera)\s*[:=]?\s*(jee\s+main|jee\s+advanced|neet|boards?\s+202\d|cuet|upsc)/i;
  const examMatch = trimmed.match(examRegex);
  if (examMatch && examMatch[1] && !isQuestion(trimmed)) {
    return {
      fact: `Target Exam: ${examMatch[1].toUpperCase().trim()}`,
      category: "academic_goal",
    };
  }

  return null;
}

/**
 * Checks if input is an explicit memory command (e.g. "Remember that...", "Yaad rakhna...")
 */
export function extractExplicitMemory(userInput: string): { fact: string; category: MemoryCategory } | null {
  if (!userInput) return null;
  const trimmed = userInput.trim();

  const patterns = [
    /^(?:please\s+)?remember\s+(?:that|this[:\s]|my\s+|me\s+as\s+)?\s*(.+)$/i,
    /^(?:please\s+)?don['’]t\s+forget\s+(?:that\s+)?\s*(.+)$/i,
    /^(?:please\s+)?keep\s+in\s+mind\s+(?:that\s+)?\s*(.+)$/i,
    /^(?:please\s+)?save\s+(?:this\s+)?(?:to\s+)?(?:edonra\s+)?memory[:\s]+\s*(.+)$/i,
    /^(?:please\s+)?note\s+(?:that\s+)?\s*(.+)$/i,
    /^(?:please\s+)?make\s+a\s+note\s+(?:that\s+)?\s*(.+)$/i,
    /^(?:(?:edonra|aido)\s*,?\s*)?(?:kripya\s+)?yaad\s+rakhna\s*(?:ki\s+)?\s*(.+)$/i,
    /^yaad\s+rakhiye\s*(?:ki\s+)?\s*(.+)$/i,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match && match[1]) {
      let extracted = match[1].trim();
      extracted = extracted.replace(/[.!]+$/, "").trim();

      if (extracted.length >= 3 && !isSensitiveInfo(extracted)) {
        const category = categorizeMemory(extracted);
        return { fact: extracted, category };
      }
    }
  }

  const rememberSuffixPattern = /^(.+?)[,.]?\s+(?:please\s+)?(?:remember\s+(?:it|this)|yaad\s+rakhna)$/i;
  const suffixMatch = trimmed.match(rememberSuffixPattern);
  if (suffixMatch && suffixMatch[1]) {
    const extracted = suffixMatch[1].trim();
    if (extracted.length >= 3 && !isSensitiveInfo(extracted)) {
      const category = categorizeMemory(extracted);
      return { fact: extracted, category };
    }
  }

  return null;
}

/**
 * Checks for nuanced potential study habits that might benefit from confirmation:
 * "Should I remember this for future conversations?"
 */
export function detectMemoryProposal(
  userInput: string,
  existingMemories: MemoryItem[] = []
): MemoryProposal | null {
  if (!userInput) return null;
  const trimmed = userInput.trim();
  if (trimmed.length < 10 || trimmed.length > 250 || isSensitiveInfo(trimmed) || isQuestion(trimmed)) {
    return null;
  }

  const existingTexts = existingMemories.map((m) => (m.information || m.text || "").toLowerCase());

  const proposalPatterns: Array<{ regex: RegExp; category: MemoryCategory; format: (val: string) => string }> = [
    {
      regex: /(?:mujhe|i\s+want)\s+(?:to\s+score|score\s+karna\s+hai)\s+(?:more\s+than\s+|above\s+)?(\d{2}%\s*(?:in\s+boards|in\s+class\s+\d{1,2})?)/i,
      category: "academic_goal",
      format: (val) => `Academic Goal: Target score ${val.trim()}`,
    },
    {
      regex: /(?:i\s+learn\s+best\s+with|mujhe\s+samajhne\s+ke\s+liye)\s+([a-zA-Z\s&]+(?:analogies|examples|flowcharts|diagrams|formulas|questions))/i,
      category: "learning_style",
      format: (val) => `Learning Style: Learns best with ${val.trim()}`,
    },
    {
      regex: /(?:meri\s+strongest\s+subject|i\s+am\s+very\s+good\s+at)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+)?)/i,
      category: "strong_subject",
      format: (val) => `Strong subject: ${capitalizeWords(val.trim())}`,
    },
  ];

  for (const { regex, category, format } of proposalPatterns) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      const fact = format(match[1]);
      if (!existingTexts.includes(fact.toLowerCase())) {
        return {
          id: `prop_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          fact,
          category,
          sourceText: trimmed,
          timestamp: Date.now(),
        };
      }
    }
  }

  return null;
}

function isQuestion(str: string): boolean {
  return str.endsWith("?") || /^(what|how|why|when|where|who|explain|define|kya|kaise|kyun|kab|kidhar|batao)\b/i.test(str.trim());
}

function capitalizeWords(str: string): string {
  return str
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
