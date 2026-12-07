import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '../config/env';
import { supabase } from '../config/supabase';
import { authService } from '../services/authService';
import type { AdminUser } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  admin: AdminUser | null;
  loading: boolean;
  configured: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCurrentSession = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    try {
      setError(null);
      const currentSession = await authService.getSession();
      setSession(currentSession);
      if (currentSession) {
        const adminProfile = await authService.ensureAdminAccess(
          currentSession.user.email ?? 'Admin Terapis'
        );
        if (!adminProfile) {
          await authService.signOut();
          setSession(null);
          setAdmin(null);
          setError('Akun ini belum terdaftar sebagai admin.');
        } else {
          setAdmin(adminProfile);
        }
      } else {
        setAdmin(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat sesi autentikasi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCurrentSession();

    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setAdmin(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadCurrentSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await authService.signIn(email, password);
    setSession(result.session);
    setAdmin(result.admin);
    setError(null);
  }, []);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setSession(null);
    setAdmin(null);
  }, []);

  const refreshAdmin = useCallback(async () => {
    if (!session) return;
    const adminProfile = await authService.ensureAdminAccess();
    setAdmin(adminProfile);
  }, [session]);

  return (
    <AuthContext.Provider
      value={{
        session,
        admin,
        loading,
        configured: isSupabaseConfigured,
        error,
        signIn,
        signOut,
        refreshAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
