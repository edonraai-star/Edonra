import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
  GoogleAuthProvider,
} from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { AuthUser } from "../types";

export const AUTH_STORAGE_KEY = "aido_auth_user";
export const AUTH_CHANGE_EVENT = "aido_auth_state_change";

/**
 * Transforms a Firebase User object into AIDO's AuthUser representation.
 */
export function formatFirebaseUser(user: User): AuthUser {
  return {
    id: user.uid,
    name: user.displayName || user.email?.split("@")[0] || "User",
    givenName: user.displayName ? user.displayName.split(" ")[0] : undefined,
    email: user.email || "",
    picture: user.photoURL || "",
    provider: "google",
    signedInAt: Date.now(),
  };
}

/**
 * Retrieves the currently persisted authenticated user from storage/cache.
 */
export function getAuthenticatedUser(): AuthUser | null {
  try {
    if (auth.currentUser) {
      return formatFirebaseUser(auth.currentUser);
    }
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.id && parsed.email) {
      return parsed as AuthUser;
    }
    return null;
  } catch (e) {
    console.error("Failed to parse authenticated user from storage", e);
    return null;
  }
}

/**
 * Persists an authenticated user locally for fast initial render and syncs state.
 */
export function saveAuthenticatedUser(user: AuthUser | null): void {
  try {
    if (user) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT, { detail: user }));
  } catch (e) {
    console.error("Failed to sync authenticated user", e);
  }
}

/**
 * Performs authentic Google Sign-In using Firebase Authentication.
 * Always prompts for account selection to support multiple accounts on the same device.
 */
export async function performGoogleSignIn(): Promise<AuthUser> {
  try {
    // Ensure prompt: 'select_account' is set to allow account selection and "Use another account"
    googleProvider.setCustomParameters({
      prompt: "select_account",
    });

    const result = await signInWithPopup(auth, googleProvider);
    if (!result.user || !result.user.email) {
      throw new Error("No Google account was selected.");
    }

    const authedUser = formatFirebaseUser(result.user);
    saveAuthenticatedUser(authedUser);
    return authedUser;
  } catch (error: any) {
    console.error("Firebase Google Sign-In error:", error);
    // User-friendly error message translation
    const rawMsg = String(error?.message || "");
    if (error.code === "auth/popup-closed-by-user") {
      throw new Error("Sign-in cancelled. Please select a Google account to continue.");
    } else if (error.code === "auth/cancelled-popup-request") {
      throw new Error("Only one sign-in window can be open at a time.");
    } else if (error.code === "auth/popup-blocked") {
      throw new Error("Sign-in popup was blocked by the browser. Please allow popups for this site.");
    } else if (error.code === "auth/unauthorized-domain") {
      throw new Error(
        `This domain (${window.location.hostname}) is not authorized in Firebase Authentication > Settings > Authorized domains.`
      );
    } else if (
      rawMsg.includes("access_denied") ||
      rawMsg.includes("verification process") ||
      error.code === "auth/internal-error"
    ) {
      throw new Error(
        "Google blocked sign-in (403: access_denied) because the OAuth app is in Testing mode. Add your Google email under Google Cloud Console > Google Auth platform > Audience > Test users."
      );
    }
    throw new Error(error.message || "Failed to authenticate with Google.");
  }
}

/**
 * Fully logs out the current user from Firebase and clears local session.
 */
export async function logoutUser(): Promise<void> {
  try {
    await signOut(auth);
    saveAuthenticatedUser(null);
  } catch (error) {
    console.error("Firebase sign-out error:", error);
    saveAuthenticatedUser(null);
  }
}

// Listen to Firebase Auth state transitions (e.g., page refresh, session expiration, token refresh)
onAuthStateChanged(auth, (firebaseUser) => {
  if (firebaseUser && firebaseUser.email) {
    const user = formatFirebaseUser(firebaseUser);
    saveAuthenticatedUser(user);
  } else {
    // Only clear if auth is fully initialized and currentUser is null
    if (!auth.currentUser) {
      saveAuthenticatedUser(null);
    }
  }
});
