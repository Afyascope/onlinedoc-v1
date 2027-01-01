"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { authClient } from "@/lib/auth-client";
import type { AuthSession, AuthUser, PublicRegistrationRole, UserRole } from "@/types/auth";

interface AuthContextValue {
  user: AuthUser | null;
  session: AuthSession["session"] | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  role: UserRole | null;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<{ error?: string; user?: AuthUser }>;
  register: (name: string, email: string, password: string, role: PublicRegistrationRole, redirectTo?: string) => Promise<{ error?: string; data?: any }>;
  logout: () => Promise<void>;
  refresh: () => Promise<AuthSession | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession["session"] | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async (): Promise<AuthSession | null> => {
    try {
      const { data, error } = await authClient.getSession();
      if (error) {
        setUser(null);
        setSession(null);
        return null;
      }
      if (data?.user) {
        setUser(data.user as unknown as AuthUser);
        setSession(data.session as AuthSession["session"]);
        return data as unknown as AuthSession;
      }
      setUser(null);
      setSession(null);
      return null;
    } catch {
      setUser(null);
      setSession(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = async (email: string, password: string, rememberMe?: boolean) => {
    const { data, error } = await authClient.signIn.email({
      email,
      password,
      rememberMe,
    });
    if (error) {
      return { error: error.message || error.code || "Invalid credentials" };
    }
    await refresh();
    return { user: data?.user as unknown as AuthUser };
  };

  const register = async (name: string, email: string, password: string, role: PublicRegistrationRole, redirectTo?: string) => {
    const { data, error } = await authClient.signUp.email({
      name,
      email,
      password,
      role,
      ...(redirectTo ? { callbackURL: redirectTo } : {}),
    } as any);
    if (error) {
      return { error: error.message || error.code || "Registration failed" };
    }
    return { data };
  };

  const logout = async () => {
    const { error } = await authClient.signOut();
    if (error) {
      throw new Error(error.message || "Unable to sign out");
    }
    setUser(null);
    setSession(null);
    setIsLoading(false);
  };

  const value: AuthContextValue = {
    user,
    session,
    isLoading,
    isAuthenticated: !!user && !!session,
    role: user?.role ?? null,
    login,
    register,
    logout,
    refresh,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
