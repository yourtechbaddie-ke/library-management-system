'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { syncUserProfile } from '../lib/firestore-data';
import type { User } from '../lib/types';

type Credentials = { email: string; password: string };
type Registration = Credentials & { name: string };

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  authReady: boolean;
  signInWithGoogle: () => Promise<User>;
  signIn: (credentials: Credentials) => Promise<User>;
  register: (details: Registration) => Promise<{ user: User | null; message?: string }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapFirebaseAuthError(cause: unknown, fallback: string): Error {
  if (cause instanceof Error) {
    const msg = cause.message;
    if (
      msg.includes('auth/invalid-credential') ||
      msg.includes('auth/wrong-password') ||
      msg.includes('auth/user-not-found')
    ) {
      return new Error('Invalid email address or password.');
    }
    if (msg.includes('auth/email-already-in-use')) {
      return new Error('An account with this email address already exists. Try signing in instead.');
    }
    if (msg.includes('auth/weak-password')) {
      return new Error('Use a stronger password with at least 8 characters.');
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return new Error('Google sign-in window was closed before completing.');
    }
    if (msg.includes('auth/popup-blocked')) {
      return new Error('Browser blocked the sign-in popup. Allow popups for this site and try again.');
    }
    if (msg.includes('auth/operation-not-allowed')) {
      return new Error(
        'Email/password sign-in is not enabled on this project. Please use Continue with Google.',
      );
    }
    return cause;
  }
  return new Error(fallback);
}

async function establishBackendSession(fbUser: FirebaseUser): Promise<User> {
  try {
    const idToken = await fbUser.getIdToken();
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ idToken }),
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { user?: User };
      if (data?.user?.id) {
        return data.user;
      }
    }
  } catch {
    // Fall back to direct profile sync below if session endpoint is momentarily unreachable
  }
  return syncUserProfile(fbUser);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);

  const syncCurrentFirebaseUser = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setUser(null);
      setLoading(false);
      setAuthReady(true);
      return;
    }
    try {
      const profile = await establishBackendSession(current);
      setUser(profile);
    } catch {
      setUser({
        id: current.uid,
        name: current.displayName || current.email?.split('@')[0] || 'Library Member',
        email: current.email || '',
        role: 'PATRON',
      });
    } finally {
      setLoading(false);
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setLoading(false);
        setAuthReady(true);
        return;
      }
      setLoading(true);
      void establishBackendSession(fbUser)
        .then((profile) => {
          setUser(profile);
        })
        .catch(() => {
          setUser({
            id: fbUser.uid,
            name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Library Member',
            email: fbUser.email || '',
            role: 'PATRON',
          });
        })
        .finally(() => {
          setLoading(false);
          setAuthReady(true);
        });
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User> => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const profile = await establishBackendSession(result.user);
      setUser(profile);
      setAuthReady(true);
      return profile;
    } catch (cause) {
      throw mapFirebaseAuthError(cause, 'Could not complete Google sign-in.');
    }
  }, []);

  const signIn = useCallback(async (credentials: Credentials): Promise<User> => {
    try {
      const result = await signInWithEmailAndPassword(
        auth,
        credentials.email.trim(),
        credentials.password,
      );
      const profile = await establishBackendSession(result.user);
      setUser(profile);
      setAuthReady(true);
      return profile;
    } catch (cause) {
      throw mapFirebaseAuthError(cause, 'Could not sign in.');
    }
  }, []);

  const register = useCallback(async (details: Registration) => {
    try {
      const result = await createUserWithEmailAndPassword(
        auth,
        details.email.trim(),
        details.password,
      );
      if (details.name.trim()) {
        await updateProfile(result.user, { displayName: details.name.trim().slice(0, 120) });
      }
      const profile = await establishBackendSession(result.user);
      setUser(profile);
      setAuthReady(true);
      return { user: profile };
    } catch (cause) {
      throw mapFirebaseAuthError(cause, 'Could not create your account.');
    }
  }, []);

  const signOut = useCallback(async () => {
    await Promise.all([
      firebaseSignOut(auth).catch(() => undefined),
      fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => undefined),
    ]);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      authReady,
      signInWithGoogle,
      signIn,
      register,
      signOut,
      refresh: syncCurrentFirebaseUser,
    }),
    [user, loading, authReady, signInWithGoogle, signIn, register, signOut, syncCurrentFirebaseUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
