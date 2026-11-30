// src/lib/authSession.ts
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
    localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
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

// Control de concurrencia: si 3 peticiones fallan con 401 al mismo tiempo, dispara un solo refresh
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

// Interceptor global de fetch con reintento único ante 401 por token expirado (Task 61A.2)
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

// Asistente anti-typos de dominios frecuentes (Task 61A.3)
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