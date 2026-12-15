// components/Navbar.tsx
"use client";

import Link from 'next/link';
import { useState, useEffect, useRef, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import MandatoryReviewModal from './MandatoryReviewModal';
import NotificationBell from './NotificationBell';
import CartDrawer from './CartDrawer';
import { useCart } from '../providers/CartProvider';
import {
  API_BASE,
  authFetch,
  fetchCurrentUserProfile,
  getAccessToken,
  getStoredUser,
  logoutSession,
} from '../lib/authSession';

export default function Navbar() {
  const pathname = usePathname();
  const { totalUnits, setDrawerOpen } = useCart();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(true);
  const [isProfileComplete, setIsProfileComplete] = useState<boolean>(true);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  const [emailBannerNotice, setEmailBannerNotice] = useState<string | null>(null);

  const [hasNotifications, setHasNotifications] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPublishMenuOpen, setIsPublishMenuOpen] = useState(false);
  const [mandatoryReview, setMandatoryReview] = useState<any | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const publishMenuRef = useRef<HTMLDivElement>(null);

  const handleLogout = async () => {
    setIsLoggedIn(false);
    setMandatoryReview(null);
    setCurrentUserId(null);
    setUserAvatarUrl(null);
    setHasNotifications(false);
    await logoutSession(true);
  };

  const checkGlobalStatus = useCallback(async () => {
    try {
      const token = getAccessToken();

      if (!token) {
        setIsLoggedIn(false);
        setMandatoryReview(null);
        setCurrentUserId(null);
        setUserAvatarUrl(null);
        setIsEmailVerified(true);
        setIsProfileComplete(true);
        return;
      }

      const storedUser = getStoredUser();
      if (storedUser) {
        setCurrentUserId(storedUser.id);
        setUserName(storedUser.name || null);
        setUserEmail(storedUser.email);
        setUserAvatarUrl(storedUser.avatarUrl || null);
        setAvatarError(false);
        if (typeof storedUser.isEmailVerified === 'boolean') {
          setIsEmailVerified(storedUser.isEmailVerified);
        }
        if (typeof storedUser.isProfileComplete === 'boolean') {
          setIsProfileComplete(storedUser.isProfileComplete);
        }
      } else {
        const parts = token.split('.');
        if (parts.length === 3) {
          const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
          const payload = JSON.parse(atob(padded));
          setCurrentUserId(payload.userId);
          setUserEmail(payload.email || null);
          if (typeof payload.isEmailVerified === 'boolean') {
            setIsEmailVerified(payload.isEmailVerified);
          }
        }
      }

      const [resDashboard, me] = await Promise.all([
        authFetch(
          `${API_BASE}/user/dashboard`,
          {},
          { redirectOnAuthFailure: pathname !== '/login' && pathname !== '/register' }
        ),
        fetchCurrentUserProfile(false),
      ]);

      if (resDashboard.status === 401) {
        setIsLoggedIn(false);
        setMandatoryReview(null);
        setCurrentUserId(null);
        return;
      }

      setIsLoggedIn(true);

      if (me) {
        setCurrentUserId(me.id);
        setUserName(me.name || null);
        setUserEmail(me.email);
        setUserAvatarUrl(me.avatarUrl || null);
        setAvatarError(false);
        if (typeof me.isEmailVerified === 'boolean') setIsEmailVerified(me.isEmailVerified);
        if (typeof me.isProfileComplete === 'boolean') setIsProfileComplete(me.isProfileComplete);
      }

      if (resDashboard.ok) {
        let totalPending = 0;
        const data = await resDashboard.json();

        const pendingQuestions = data.notifications?.pendingQuestions || [];
        const answersReceived = data.notifications?.answersReceived || [];
        const pendingReviews = data.notifications?.pendingReviews || [];

        totalPending += pendingQuestions.length + answersReceived.length;

        if (pendingReviews.length > 0) {
          setMandatoryReview(pendingReviews[0]);
        } else {
          setMandatoryReview(null);
        }

        const resChats = await authFetch(
          `${API_BASE}/chat/inbox`,
          {},
          { redirectOnAuthFailure: false }
        );

        if (resChats.ok) {
          const chats = await resChats.json();
          const unreadMessages = chats.reduce(
            (acc: number, chat: any) => acc + (chat._count?.messages || 0),
            0
          );
          totalPending += unreadMessages;
        }
        setHasNotifications(totalPending > 0);
      }
    } catch (e) {
      console.error('Error verificando estado de sesión:', e);
    } finally {
      setIsChecking(false);
    }
  }, [pathname]);

  useEffect(() => {
    void checkGlobalStatus();
    setIsMenuOpen(false);
    setIsPublishMenuOpen(false);
  }, [pathname, checkGlobalStatus]);

  useEffect(() => {
    const onAuthChanged = () => {
      const updated = getStoredUser();
      if (updated) {
        setUserAvatarUrl(updated.avatarUrl || null);
        setAvatarError(false);
        setUserName(updated.name || null);
        if (typeof updated.isProfileComplete === 'boolean') {
          setIsProfileComplete(updated.isProfileComplete);
        }
        if (typeof updated.isEmailVerified === 'boolean') {
          setIsEmailVerified(updated.isEmailVerified);
        }
      } else {
        setIsLoggedIn(false);
        setUserAvatarUrl(null);
      }
    };
    window.addEventListener('mv-auth-changed', onAuthChanged);
    return () => window.removeEventListener('mv-auth-changed', onAuthChanged);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
      if (publishMenuRef.current && !publishMenuRef.current.contains(event.target as Node)) {
        setIsPublishMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleResendVerification = async () => {
    setIsResendingEmail(true);
    setEmailBannerNotice(null);
    try {
      const res = await authFetch(`${API_BASE}/auth/resend-verification`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        if (data.alreadyVerified) {
          setIsEmailVerified(true);
        }
        setEmailBannerNotice(data.message || 'Correo de confirmación reenviado.');
      } else {
        setEmailBannerNotice(data.error || 'No se pudo reenviar el correo.');
      }
    } catch {
      setEmailBannerNotice('Error de conexión al reenviar el correo.');
    } finally {
      setIsResendingEmail(false);
    }
  };

  const userInitials = (userName || userEmail || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const isReverseMarketActive = pathname === '/se-busca';

  return (
    <>
      {mandatoryReview && <MandatoryReviewModal />}
      <CartDrawer />

      <nav className="w-full bg-white shadow-sm border-b border-slate-200/80 sticky top-0 z-999">
        <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
          <div className="flex justify-between items-center h-14 gap-2">
            <Link
              href="/"
              className="flex items-center gap-2.5 hover:opacity-85 transition-opacity shrink-0"
            >
              <img
                src="/iso-color.png"
                alt="Mission Vende Isotipo"
                className="h-7 md:h-8 w-auto object-contain"
              />
              <img
                src="/logo-horizontal.png"
                alt="Mission Vende"
                className="hidden md:block h-5 w-auto object-contain mt-0.5"
              />
            </Link>

            <div className="flex items-center gap-2 sm:gap-2.5">
              <Link
                href="/se-busca"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black border transition-all shrink-0 ${
                  isReverseMarketActive
                    ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                    : 'bg-purple-50 hover:bg-purple-100 text-purple-800 border-purple-200'
                }`}
              >
                <span>🔄</span>
                <span className="hidden xs:inline sm:inline">Mercado Inverso</span>
                <span className="sm:hidden">Pedir</span>
              </Link>

              {/* Botón de Carrito Multi-Producto por Tienda (Task 68.2) */}
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Abrir carrito"
                className="relative h-9 w-9 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-[#1a237e] flex items-center justify-center transition-colors shrink-0"
              >
                <span className="text-base leading-none">🛒</span>
                {totalUnits > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1a237e] text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">
                    {totalUnits > 9 ? '9+' : totalUnits}
                  </span>
                )}
              </button>

              {!isChecking && (
                <>
                  {isLoggedIn ? (
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      {/* Campana In-App + Web Push VAPID (Task 68.3) */}
                      <NotificationBell />

                      <div className="relative hidden sm:block" ref={publishMenuRef}>
                        <button
                          onClick={() => setIsPublishMenuOpen(!isPublishMenuOpen)}
                          className="flex items-center gap-1.5 bg-[#1a237e] hover:bg-[#121858] text-white px-4 py-1.5 rounded-full font-bold text-xs shadow-sm transition-all active:scale-95"
                        >
                          <span className="text-base leading-none">+</span> Publicar
                        </button>

                        {isPublishMenuOpen && (
                          <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden py-1.5 animate-in fade-in zoom-in-95 duration-150 origin-top-right z-1000">
                            <Link
                              href="/publicar"
                              className="block px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#1a237e] transition-colors border-b border-slate-100"
                            >
                              📦 Vender Producto/Servicio
                            </Link>
                            <Link
                              href="/se-busca"
                              className="block px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-purple-50 hover:text-purple-700 transition-colors"
                            >
                              🔄 Mercado Inverso (Pedir)
                            </Link>
                          </div>
                        )}
                      </div>

                      <div className="relative" ref={menuRef}>
                        <button
                          onClick={() => setIsMenuOpen(!isMenuOpen)}
                          className="flex items-center gap-2 focus:outline-none group"
                          aria-label="Menú de usuario"
                        >
                          <div className="relative h-9 w-9 rounded-full bg-[#1a237e] text-white border border-slate-200 group-hover:border-[#1a237e]/60 transition-colors flex items-center justify-center overflow-hidden">
                            {userAvatarUrl && !avatarError ? (
                              <img
                                src={userAvatarUrl}
                                alt={userName || 'Usuario'}
                                onError={() => setAvatarError(true)}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-xs font-black tracking-tight">
                                {userInitials}
                              </span>
                            )}
                            {hasNotifications && (
                              <span className="absolute top-0 right-0 block h-2.5 w-2.5 rounded-full bg-[#d50000] ring-2 ring-white animate-pulse" />
                            )}
                          </div>
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden py-1.5 animate-in fade-in zoom-in-95 duration-150 origin-top-right z-1000">
                            {!isProfileComplete && (
                              <Link
                                href="/onboarding/profile"
                                className="block px-4 py-2.5 text-xs font-black text-amber-800 bg-amber-50 hover:bg-amber-100 transition-colors border-b border-amber-200"
                              >
                                ⚠️ Completar datos para operar
                              </Link>
                            )}

                            <Link
                              href="/publicar"
                              className="block sm:hidden px-4 py-2.5 text-sm text-[#1a237e] font-bold hover:bg-slate-50 transition-colors border-b border-slate-100"
                            >
                              + Publicar Venta
                            </Link>
                            <Link
                              href="/se-busca"
                              className="block sm:hidden px-4 py-2.5 text-sm text-purple-600 font-bold hover:bg-purple-50 transition-colors border-b border-slate-100"
                            >
                              + Publicar Necesidad
                            </Link>

                            <Link
                              href="/dashboard"
                              className="block px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#1a237e] transition-colors border-b border-slate-100"
                            >
                              📊 Ir a Mi Panel
                              {hasNotifications && (
                                <span className="ml-2 text-[10px] bg-[#d50000] text-white px-2 py-0.5 rounded-full">
                                  Nuevos
                                </span>
                              )}
                            </Link>

                            <div className="py-1">
                              <Link
                                href={currentUserId ? `/profile/${currentUserId}` : '#'}
                                className="block px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                              >
                                👁️ Ver mi Perfil Público
                              </Link>
                              <Link
                                href="/profile/edit"
                                className="block px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                              >
                                ✏️ Editar Perfil y Cuentas
                              </Link>
                            </div>

                            <div className="border-t border-slate-100 py-1 mt-1">
                              <button
                                onClick={() => void handleLogout()}
                                className="w-full text-left px-4 py-2 text-sm font-medium text-[#d50000] hover:bg-red-50 transition-colors"
                              >
                                🚪 Cerrar Sesión
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Link
                        href="/login"
                        className="text-xs sm:text-sm font-bold text-slate-600 hover:text-[#1a237e] transition-colors px-2.5 py-1.5"
                      >
                        Iniciar Sesión
                      </Link>
                      <Link
                        href="/register"
                        className="text-xs sm:text-sm font-bold bg-[#1a237e] hover:bg-[#121858] text-white px-3.5 py-1.5 rounded-full shadow-sm transition-all active:scale-95"
                      >
                        Registrarse
                      </Link>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {isLoggedIn && !isEmailVerified && (
          <div className="bg-amber-50 border-t border-amber-200 px-4 py-2 text-xs text-amber-900">
            <div className="container mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-2">
              <p className="font-medium text-center sm:text-left">
                📩 Confirmá tu correo{userEmail ? ` (${userEmail})` : ''} para habilitar
                publicaciones y cobros protegidos.
                {emailBannerNotice && (
                  <span className="ml-2 font-bold text-emerald-800">{emailBannerNotice}</span>
                )}
              </p>
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                disabled={isResendingEmail}
                className="shrink-0 bg-amber-900 hover:bg-amber-950 disabled:opacity-50 text-white font-bold px-3 py-1 rounded-lg transition-colors"
              >
                {isResendingEmail ? 'Enviando...' : 'Reenviar correo de confirmación'}
              </button>
            </div>
          </div>
        )}
      </nav>
    </>
  );
}