import { useState, useEffect, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import type { UserProfile, UserRole } from '../types';

export interface AuthState {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

/**
 * Hook quản lý phiên đăng nhập Supabase Auth và thông tin phân quyền từ bảng public.profiles
 */
export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => {
        if (!isMounted) return;
        setSession(initialSession);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Lỗi kiểm tra phiên đăng nhập:', err);
        if (isMounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Tải thông tin hồ sơ & vai trò từ bảng public.profiles khi có user đăng nhập
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || !isSupabaseConfigured) {
      setProfile(null);
      return;
    }

    let isMounted = true;

    const loadProfile = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (!isMounted) return;

      if (!error && data) {
        setProfile(data as UserProfile);
      } else {
        // Fallback từ metadata của auth.users nếu chưa có bản ghi trong profiles
        const userMeta = session.user.user_metadata || {};
        const fallbackRole: UserRole =
          userMeta.role === 'accountant' ? 'accountant' : 'leader';

        setProfile({
          id: userId,
          role: fallbackRole,
          full_name: userMeta.full_name || session.user.email || 'Người dùng nội bộ',
          email: session.user.email || null,
          phone: null,
          avatar_url: null,
        });
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, [session?.user?.id, session?.user?.email, session?.user?.user_metadata]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      throw new Error('Chưa cấu hình kết nối Supabase trong file .env.');
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('invalid login credentials')) {
        throw new Error('Email hoặc mật khẩu không chính xác.');
      }
      if (msg.includes('email not confirmed')) {
        throw new Error('Tài khoản chưa được xác nhận email. Vui lòng kiểm tra hộp thư hoặc bật Auto Confirm trên Supabase.');
      }
      throw new Error(`Đăng nhập thất bại: ${error.message}`);
    }
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Lỗi đăng xuất:', error);
      throw new Error(`Đăng xuất thất bại: ${error.message}`);
    }
  }, []);

  return {
    session,
    user: session?.user ?? null,
    profile,
    loading,
    signIn,
    signOut,
  };
}
