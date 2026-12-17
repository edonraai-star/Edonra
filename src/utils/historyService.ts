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
import { ChatSession } from "../types";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * Standard Firestore error handler per security specifications
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
}

const getUserSessionsStorageKey = (uid: string) => `aido_user_sessions_${uid}`;
const getUserCurrentSessionKey = (uid: string) => `aido_user_current_session_${uid}`;

/**
 * Strips undefined properties and cleans objects before writing to Firestore
 */
function sanitizeForFirestore(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== "object") return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeForFirestore);
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = sanitizeForFirestore(value);
    }
  }
  return clean;
}

/**
 * Retrieves locally cached sessions for a specific user UID
 */
export function getUserLocalSessions(userId?: string | null): ChatSession[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(getUserSessionsStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((s): s is ChatSession => Boolean(s && typeof s === "object" && s.id && (!s.userId || s.userId === userId)))
      .map((s) => ({
        id: String(s.id),
        userId: userId,
        title: s.title || "Conversation",
        createdAt: Number(s.createdAt) || Date.now(),
        updatedAt: Number(s.updatedAt) || Number(s.createdAt) || Date.now(),
        messages: Array.isArray(s.messages) ? s.messages : [],
      }))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch (e) {
    console.error(`Failed to load local sessions for user ${userId}:`, e);
    return [];
  }
}

/**
 * Caches sessions for a specific user UID
 */
export function setUserLocalSessions(userId: string | null | undefined, sessions: ChatSession[]): void {
  if (!userId) return;
  try {
    localStorage.setItem(getUserSessionsStorageKey(userId), JSON.stringify(sessions));
  } catch (e) {
    console.error(`Failed to save local sessions for user ${userId}:`, e);
  }
}

/**
 * Retrieves the currently active session ID for a specific user UID
 */
export function getUserCurrentSessionId(userId?: string | null): string | null {
  if (!userId) return null;
  try {
    return localStorage.getItem(getUserCurrentSessionKey(userId)) || null;
  } catch {
    return null;
  }
}

/**
 * Saves the active session ID for a specific user UID
 */
export function setUserCurrentSessionId(userId: string | null | undefined, sessionId: string | null): void {
  if (!userId) return;
  try {
    if (sessionId) {
      localStorage.setItem(getUserCurrentSessionKey(userId), sessionId);
    } else {
      localStorage.removeItem(getUserCurrentSessionKey(userId));
    }
  } catch (e) {
    console.error(`Failed to save active session ID for user ${userId}:`, e);
  }
}

/**
 * Subscribes to real-time chat sessions in Firestore for the currently signed-in user.
 * Waits until Firebase Auth confirms the active user UID before attaching onSnapshot.
 */
export function subscribeUserSessions(
  userId: string,
  onUpdate: (sessions: ChatSession[]) => void,
  onError?: (err: any) => void
): () => void {
  if (!userId) {
    onUpdate([]);
    return () => {};
  }

  // Immediately provide local cached sessions while Firebase Auth initializes
  onUpdate(getUserLocalSessions(userId));

  const path = `users/${userId}/sessions`;
  let snapshotUnsubscribe: (() => void) | null = null;
  let isDisposed = false;

  const attachSnapshotListener = () => {
    if (isDisposed || snapshotUnsubscribe) return;
    if (!auth.currentUser || auth.currentUser.uid !== userId) return;

    try {
      const sessionsCol = collection(db, "users", userId, "sessions");
      const q = query(sessionsCol);

      snapshotUnsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: ChatSession[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data && (!data.userId || data.userId === userId)) {
              list.push({
                id: docSnap.id,
                userId: userId,
                title: data.title || "Conversation",
                createdAt: Number(data.createdAt) || Date.now(),
                updatedAt: Number(data.updatedAt) || Number(data.createdAt) || Date.now(),
                messages: Array.isArray(data.messages) ? data.messages : [],
              });
            }
          });

          list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          setUserLocalSessions(userId, list);
          onUpdate(list);
        },
        (error) => {
          const errMsg = error instanceof Error ? error.message : String(error);
          if (errMsg.toLowerCase().includes("missing or insufficient permissions")) {
            console.warn(`[EDONRA Sessions] Using local session cache for ${path}.`);
            onUpdate(getUserLocalSessions(userId));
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
 * Saves or updates a session under the specified user UID in Firestore
 */
export async function saveUserSession(userId: string, session: ChatSession): Promise<void> {
  if (!userId || !session.id) return;
  if (!auth.currentUser || auth.currentUser.uid !== userId) return;

  const path = `users/${userId}/sessions/${session.id}`;

  try {
    const sessionRef = doc(db, "users", userId, "sessions", session.id);
    const payload = sanitizeForFirestore({
      id: String(session.id).slice(0, 128),
      userId: userId,
      title: String(session.title || "Conversation").slice(0, 300),
      createdAt: Number(session.createdAt) || Date.now(),
      updatedAt: Number(session.updatedAt) || Date.now(),
      messages: Array.isArray(session.messages) ? session.messages.slice(-500) : [],
    });

    await setDoc(sessionRef, payload, { merge: true });
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    if (errMsg.toLowerCase().includes("missing or insufficient permissions")) {
      console.warn(`[EDONRA Sessions] Saved session locally (${path}).`);
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Deletes a session belonging to the specified user UID from Firestore
 */
export async function deleteUserSession(userId: string, sessionId: string): Promise<void> {
  if (!userId || !sessionId) return;
  if (!auth.currentUser || auth.currentUser.uid !== userId) return;

  const path = `users/${userId}/sessions/${sessionId}`;

  try {
    const sessionRef = doc(db, "users", userId, "sessions", sessionId);
    await deleteDoc(sessionRef);
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    if (errMsg.toLowerCase().includes("missing or insufficient permissions")) {
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

