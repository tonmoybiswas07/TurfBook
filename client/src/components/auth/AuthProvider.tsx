"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiRequest, setCsrfToken } from "@/lib/api";
import type { AuthUser } from "@/lib/auth";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

interface AuthSessionResponse {
  user: AuthUser;
  csrfToken: string;
  isNewUser?: boolean;
}

interface AuthContextValue {
  /** The logged-in user, or null when logged out. */
  user: AuthUser | null;
  /** "loading" while the first /api/auth/me check is in flight. */
  status: AuthStatus;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  loginWithGoogle: (credential: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** Clears local auth state (used when the API says the session is gone). */
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const applySession = useCallback((session: AuthSessionResponse): AuthUser => {
    // Login/register/google rotate the CSRF token; remember the new one.
    setCsrfToken(session.csrfToken);
    setUser(session.user);
    setStatus("authenticated");
    return session.user;
  }, []);

  const clearSession = useCallback(() => {
    setCsrfToken(null);
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  // On first load, ask the API who is logged in (the HttpOnly cookie is sent
  // automatically). A 401 simply means "no session yet".
  useEffect(() => {
    let cancelled = false;

    async function loadCurrentUser() {
      try {
        const data = await apiRequest<{ user: AuthUser }>("/api/auth/me");
        if (cancelled) return;
        setUser(data.user);
        setStatus("authenticated");
      } catch {
        if (cancelled) return;
        setUser(null);
        setStatus("unauthenticated");
      }
    }

    void loadCurrentUser();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (input: LoginInput): Promise<AuthUser> => {
      const session = await apiRequest<AuthSessionResponse>("/api/auth/login", {
        method: "POST",
        body: input,
      });
      return applySession(session);
    },
    [applySession],
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<AuthUser> => {
      const session = await apiRequest<AuthSessionResponse>("/api/auth/register", {
        method: "POST",
        body: input,
      });
      return applySession(session);
    },
    [applySession],
  );

  const loginWithGoogle = useCallback(
    async (credential: string): Promise<AuthUser> => {
      const session = await apiRequest<AuthSessionResponse>("/api/auth/google", {
        method: "POST",
        body: { credential },
      });
      return applySession(session);
    },
    [applySession],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await apiRequest<null>("/api/auth/logout", { method: "POST" });
    } catch {
      // Even if the request fails (for example the session already expired),
      // clear the local state so the UI reflects "logged out".
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login,
      register,
      loginWithGoogle,
      logout,
      clearSession,
    }),
    [user, status, login, register, loginWithGoogle, logout, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Access the current auth state and actions. Must be used inside AuthProvider. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an <AuthProvider>.");
  }

  return context;
}
