import React, { useState, useEffect, useCallback } from 'react';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase';
import { AuthContext } from '../../hooks/authContext';
import type { UserProfile, UserRole } from '../../types/domain';

const DEV_ADMIN_KEY = 'civicassist_v2_dev_admin_session';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSupabaseProfile = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      try {
        const raw = sessionStorage.getItem(DEV_ADMIN_KEY);
        if (raw) setUserProfile(JSON.parse(raw) as UserProfile);
      } catch {
        // Ignore
      }
      setLoading(false);
      return;
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) {
        setUserProfile(null);
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      setUserProfile({
        id: user.id,
        role: (profile?.role as UserRole) ?? 'citizen',
        fullName: profile?.full_name ?? '',
        preferredLanguage:
          profile?.preferred_language === 'en'
            ? 'en'
            : profile?.preferred_language === 'hi'
              ? 'hi'
              : 'te',
        isSuspended: Boolean(profile?.is_suspended),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSupabaseProfile();
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void loadSupabaseProfile();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadSupabaseProfile]);

  const signInStaffEmail = async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { error: 'Admin sign-in requires Supabase configuration (.env.local).' };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return error ? { error: error.message } : {};
  };

  const enableLocalDevStaffPreview = (role: UserRole = 'administrator') => {
    if (isSupabaseConfigured) return;
    const devProfile: UserProfile = {
      id: 'dev-admin-1',
      role,
      fullName: 'Local Dev Administrator',
      preferredLanguage: 'te',
      isSuspended: false,
    };
    try {
      sessionStorage.setItem(DEV_ADMIN_KEY, JSON.stringify(devProfile));
    } catch {
      // Ignore
    }
    setUserProfile(devProfile);
  };

  const signOut = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    try {
      sessionStorage.removeItem(DEV_ADMIN_KEY);
    } catch {
      // Ignore
    }
    setUserProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        userProfile,
        loading,
        isConfigured: isSupabaseConfigured,
        sendPhoneOtp: async () => ({ error: 'Not enabled in this build.' }),
        verifyPhoneOtp: async () => ({ error: 'Not enabled in this build.' }),
        signInStaffEmail,
        enableLocalDevStaffPreview,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
