import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../utils/supabase';
import { unregisterPushToken } from '../utils/push';

type UserRole = 'user' | 'mitra' | 'admin' | 'owner';

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  role: UserRole | null;
  isLoading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    // Role dimuat di background — TIDAK memblokir splash. Jika query `users`
    // lambat atau gagal (mis. RLS), aplikasi tetap masuk dan default ke 'user'.
    const loadProfile = (nextSession: Session | null) => {
      if (!nextSession?.user) {
        if (mounted) setRole(null);
        return;
      }
      supabase
        .from('users')
        .select('role')
        .eq('id', nextSession.user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (mounted) setRole((data?.role as UserRole | undefined) ?? 'user');
        });
    };

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setIsLoading(false); // langsung lepas splash
      loadProfile(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setIsLoading(false);
      loadProfile(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    try {
      await unregisterPushToken();
    } catch {
      // best-effort — tetap logout walau hapus token gagal
    }
    await supabase.auth.signOut();
  };

  const value = useMemo<AuthContextValue>(() => ({
    session,
    user: session?.user ?? null,
    role,
    isLoading,
    signOut,
  }), [session, role, isLoading, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return context;
}
