import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type { SupportedLanguageCode, UserProfile } from '../types/heritage';

const BOOTSTRAPPED_ADMIN_EMAIL = 'meekshipatel@gmail.com';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  isAdmin: boolean;
  isExpert: boolean;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUserPreferences: (displayName: string, preferredLanguage: SupportedLanguageCode) => Promise<void>;
  incrementAnalyzedCount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isExpert, setIsExpert] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setProfile(null);
        setIsAdmin(false);
        setIsExpert(false);
        setAuthReady(true);
        return;
      }

      const bootstrappedAdmin =
        currentUser.emailVerified && currentUser.email === BOOTSTRAPPED_ADMIN_EMAIL;

      try {
        // Check admin doc
        let adminRole = bootstrappedAdmin;
        if (!adminRole) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
            adminRole = adminSnap.exists();
          } catch {
            adminRole = false;
          }
        }
        setIsAdmin(adminRole);

        // Check expert doc
        let expertRole = adminRole;
        if (!expertRole) {
          try {
            const expertSnap = await getDoc(doc(db, 'experts', currentUser.uid));
            expertRole = expertSnap.exists() && expertSnap.data()?.active === true;
          } catch {
            expertRole = false;
          }
        }
        setIsExpert(expertRole);

        // Load or create user profile
        const userRef = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          setProfile({
            uid: data.uid,
            displayName: data.displayName || currentUser.displayName || 'Researcher',
            email: data.email || currentUser.email || undefined,
            preferredLanguage: data.preferredLanguage || 'en',
            totalAnalyzed: typeof data.totalAnalyzed === 'number' ? data.totalAnalyzed : 0,
            createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
            updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          });
        } else if (currentUser.emailVerified) {
          const displayName = (currentUser.displayName || currentUser.email?.split('@')[0] || 'Researcher').slice(0, 120);
          await setDoc(userRef, {
            uid: currentUser.uid,
            displayName,
            email: currentUser.email || '',
            preferredLanguage: 'en',
            totalAnalyzed: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile({
            uid: currentUser.uid,
            displayName,
            email: currentUser.email || undefined,
            preferredLanguage: 'en',
            totalAnalyzed: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('Error syncing user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    await sendEmailVerification(cred.user);
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateUserPreferences = async (
    displayName: string,
    preferredLanguage: SupportedLanguageCode,
  ) => {
    if (!user) return;
    const trimmed = displayName.trim().slice(0, 120) || 'Researcher';
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: trimmed,
        preferredLanguage,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) =>
        prev
          ? { ...prev, displayName: trimmed, preferredLanguage, updatedAt: new Date().toISOString() }
          : null,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const incrementAnalyzedCount = async () => {
    if (!user || !user.emailVerified) return;
    const nextCount = (profile?.totalAnalyzed ?? 0) + 1;
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        totalAnalyzed: nextCount,
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) =>
        prev ? { ...prev, totalAnalyzed: nextCount, updatedAt: new Date().toISOString() } : null,
      );
    } catch {
      // Non-blocking counter increment
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        profile,
        isAdmin,
        isExpert,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        resetPassword,
        logout,
        updateUserPreferences,
        incrementAnalyzedCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
