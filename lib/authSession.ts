// lib/authSession.ts
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const API_BASE = 'https://mosstall-desa-production.up.railway.app/api';

const TOKEN_KEY = 'token';
const REFRESH_TOKEN_KEY = 'refreshToken';
const USER_KEY = 'mv_user';

export interface StoredUser {
  id: string;
  email: string;
  name?: string | null;
  role?: string;
  isEmailVerified?: boolean;
  avatarUrl?: string | null;
  isProfileComplete?: boolean;
  phone?: string | null;
  dni?: string | null;
}

let supabaseInstance: SupabaseClient | null = null;

export const getSupabaseClient = (): SupabaseClient => {
  if (!supabaseInstance) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    supabaseInstance = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return supabaseInstance;
};

export const getAccessToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
};

export const getRefreshToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
};

export const getStoredUser = (): StoredUser | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as StoredUser) : null;
  } catch {
    return null;
  }
};

export const saveSession = (payload: {
  token?: string;
  refreshToken?: string;
  user?: StoredUser;
}) => {
  if (typeof window === 'undefined') return;
  if (payload.token) {
    localStorage.setItem(TOKEN_KEY, payload.token);
  }
  if (payload.refreshToken) {
    localStorage.setItem(REFRESH_TOKEN_KEY, payload.refreshToken);
  }
  if (payload.user) {
    const prev = getStoredUser();
    const merged: StoredUser = { ...(prev || {}), ...payload.user };
    localStorage.setItem(USER_KEY, JSON.stringify(merged));
  }
  window.dispatchEvent(new Event('mv-auth-changed'));
};

export const clearSession = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event('mv-auth-changed'));
};

let activeRefreshPromise: Promise<string | null> | null = null;
let isRedirectingToLogin = false;

export const refreshAccessToken = async (): Promise<string | null> => {
  if (typeof window === 'undefined') return null;

  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  const currentRefreshToken = getRefreshToken();
  if (!currentRefreshToken) {
    return null;
  }

  activeRefreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: currentRefreshToken }),
      });

      if (!res.ok) {
        clearSession();
        return null;
      }

      const data = await res.json();
      if (!data.token) {
        clearSession();
        return null;
      }

      saveSession({
        token: data.token,
        refreshToken: data.refreshToken || currentRefreshToken,
        user: data.user,
      });

      return data.token as string;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
};

export const authFetch = async (
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: { redirectOnAuthFailure?: boolean } = {}
): Promise<Response> => {
  const { redirectOnAuthFailure = true } = options;
  const token = getAccessToken();

  const headers = new Headers(init.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response = await fetch(input, { ...init, headers });

  if (response.status === 401 && token) {
    const renewedToken = await refreshAccessToken();

    if (renewedToken) {
      const retryHeaders = new Headers(init.headers || {});
      retryHeaders.set('Authorization', `Bearer ${renewedToken}`);
      response = await fetch(input, { ...init, headers: retryHeaders });
    } else {
      clearSession();
      if (
        redirectOnAuthFailure &&
        typeof window !== 'undefined' &&
        !isRedirectingToLogin &&
        window.location.pathname !== '/login'
      ) {
        isRedirectingToLogin = true;
        window.location.assign('/login');
      }
    }
  }

  return response;
};

export const fetchCurrentUserProfile = async (
  redirectOnAuthFailure = false
): Promise<StoredUser | null> => {
  const token = getAccessToken();
  if (!token) return null;

  try {
    const res = await authFetch(`${API_BASE}/user/me`, {}, { redirectOnAuthFailure });
    if (!res.ok) return null;
    const data = await res.json();
    const normalized: StoredUser = {
      id: data.id,
      email: data.email,
      name: data.name,
      role: data.role,
      isEmailVerified: data.isEmailVerified,
      avatarUrl: data.avatarUrl ?? null,
      isProfileComplete: Boolean(data.isProfileComplete),
      phone: data.phone ?? null,
      dni: data.dni ?? null,
    };
    saveSession({ user: normalized });
    return normalized;
  } catch {
    return null;
  }
};

export const logoutSession = async (redirectToLogin = true) => {
  const currentRefresh = getRefreshToken();
  clearSession();

  try {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut().catch(() => {});
  } catch {
    // Ignorar fallo de signOut local
  }

  if (currentRefresh) {
    void fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: currentRefresh }),
    }).catch(() => {});
  }

  if (redirectToLogin && typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
};

const DOMAIN_TYPO_MAP: Record<string, string> = {
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.com.ar': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outllok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
};

export const getEmailTypoSuggestion = (rawEmail: string): string | null => {
  const trimmed = rawEmail.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return null;

  const localPart = trimmed.slice(0, atIndex);
  const domainPart = trimmed.slice(atIndex + 1).toLowerCase();
  if (!domainPart) return null;

  const correctedDomain = DOMAIN_TYPO_MAP[domainPart];
  if (!correctedDomain) return null;

  return `${localPart}@${correctedDomain}`;
};