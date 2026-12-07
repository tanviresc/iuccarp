import { createContext, useContext, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthMeResponseDto,
  LoginInput,
  SessionInfoDto,
  SupportedLanguage,
} from '@iuccarp/shared';
import { apiFetch, ApiError } from '@/lib/api';
import i18n from '@/i18n';

interface AuthContextValue {
  data: AuthMeResponseDto | null;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<AuthMeResponseDto>;
  logout: () => Promise<void>;
  keepAlive: () => Promise<SessionInfoDto>;
  changeLanguage: (lang: SupportedLanguage) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery<AuthMeResponseDto | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await apiFetch<AuthMeResponseDto>('/api/v1/auth/me');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 30_000,
  });

  const loginMutation = useMutation({
    mutationFn: (input: LoginInput) =>
      apiFetch<AuthMeResponseDto>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(['auth', 'me'], res);
      if (res.user.preferredLanguage) {
        void i18n.changeLanguage(res.user.preferredLanguage);
      }
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => apiFetch<{ ok: boolean }>('/api/v1/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.removeQueries({ queryKey: ['notifications'] });
    },
  });

  const keepAliveMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ session: SessionInfoDto }>('/api/v1/auth/keep-alive', { method: 'POST' }),
    onSuccess: (res) => {
      queryClient.setQueryData<AuthMeResponseDto | null>(['auth', 'me'], (prev) =>
        prev ? { ...prev, session: res.session } : prev
      );
    },
  });

  const changeLanguage = async (lang: SupportedLanguage) => {
    await i18n.changeLanguage(lang);
    if (meQuery.data?.user) {
      try {
        const res = await apiFetch<{ user: AuthMeResponseDto['user'] }>('/api/v1/auth/language', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLanguage: lang }),
        });
        queryClient.setQueryData<AuthMeResponseDto | null>(['auth', 'me'], (prev) =>
          prev ? { ...prev, user: res.user } : prev
        );
      } catch {
        // Keep local language switch even if network call fails
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        data: meQuery.data ?? null,
        isLoading: meQuery.isLoading,
        login: loginMutation.mutateAsync,
        logout: async () => {
          await logoutMutation.mutateAsync();
        },
        keepAlive: async () => {
          const res = await keepAliveMutation.mutateAsync();
          return res.session;
        },
        changeLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
