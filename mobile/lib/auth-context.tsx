/**
 * ORVA Mobile — Auth Context
 * Adapted from frontend/src/lib/auth-context.tsx for React Native
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter, useSegments, useRootNavigationState, type Href } from "expo-router";
import {
  getCurrentUser,
  clearTokens,
  getUser,
  saveUser,
  isAuthenticated as checkIsAuthenticated,
} from "./api";

// ============================================
// TYPES
// ============================================

export interface UserOrganizationSummary {
  id: string;
  name: string;
  nit?: string | null;
  city: string;
  dispatch_mode: "manual" | "direct";
  wallet_balance: number;
  org_role: "owner" | "manager" | "technician";
  credit_quota?: number | null;
  quota_used: number;
  quota_remaining?: number | null;
}

export interface User {
  id: string;
  phone: string;
  email?: string;
  full_name?: string;
  avatar_url?: string;
  role?: string;
  onboarding_completed?: boolean;
  is_new_technician?: boolean;
  user_metadata?: Record<string, unknown>;
  average_rating?: number;
  organization?: UserOrganizationSummary | null;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  loginUser: (user: User) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

// ============================================
// CONTEXT
// ============================================

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  hasCompletedOnboarding: false,
  loginUser: () => {},
  refreshUser: async () => {},
  logout: async () => {},
});

export const useAuth = () => useContext(AuthContext);

// ============================================
// PROVIDER
// ============================================

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Cast a string[]: sin `.expo/types` generados (CI), expo-router tipa los
  // segmentos como una tupla literal y las comparaciones por pantalla fallan.
  const segments = useSegments() as unknown as string[];
  const router = useRouter();
  const navigationState = useRootNavigationState();

  const loadUser = useCallback(async () => {
    try {
      const isAuth = await checkIsAuthenticated();
      if (!isAuth) {
        setIsLoading(false);
        return;
      }

      const cachedUser = await getUser();
      if (cachedUser) {
        setUser(cachedUser);
      }

      try {
        const response = await getCurrentUser();
        if (response.user) {
          setUser(response.user);
          await saveUser(response.user);
        }
      } catch (err) {
        console.error("Failed to refresh user from server:", err);
      }
    } catch (err) {
      console.error("Failed to load user:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    if (isLoading) return;
    if (!navigationState?.key) return;

    const firstSegment = (segments[0] || "") as string;
    if (firstSegment === "index" || firstSegment === "") return;

    const inAuthGroup = firstSegment === "(auth)" || firstSegment === "auth";

    if (!user && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (user && inAuthGroup) {
      const currentScreen = segments[1] || "";
      if (
        currentScreen === "onboarding" ||
        currentScreen === "verification" ||
        currentScreen === "quiz"
      ) {
        return;
      }

      if (!user.onboarding_completed && !user.full_name) {
        router.replace("/(auth)/onboarding");
      } else if (user.role === "company_admin") {
        router.replace("/(tech)/taller" as Href);
      } else if (user.role === "technician") {
        router.replace("/(tech)/dashboard");
      } else {
        router.replace("/(client)/services");
      }
    }
  }, [user, segments, isLoading, navigationState?.key, router]);

  const loginUser = useCallback((u: User) => {
    setUser(u);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const response = await getCurrentUser();
      if (response.user) {
        setUser(response.user);
        await saveUser(response.user);
      }
    } catch (err) {
      console.error("Failed to refresh user:", err);
    }
  }, []);

  const logout = useCallback(async () => {
    await clearTokens();
    setUser(null);
    router.replace("/(auth)/login");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        hasCompletedOnboarding: !!user?.onboarding_completed || !!user?.full_name,
        loginUser,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
