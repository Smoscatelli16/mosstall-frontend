// src/components/Navbar.tsx
"use client";

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import MandatoryReviewModal from './MandatoryReviewModal';

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [hasNotifications, setHasNotifications] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPublishMenuOpen, setIsPublishMenuOpen] = useState(false);
  const [mandatoryReview, setMandatoryReview] = useState<any | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const publishMenuRef = useRef<HTMLDivElement>(null);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setIsLoggedIn(false);
    setMandatoryReview(null);
    setCurrentUserId(null);
    setHasNotifications(false);

    if (pathname !== '/login') {
      router.push('/login');
      router.refresh();
    }
  };

  const checkGlobalStatus = async () => {
    try {
      const token = localStorage.getItem('token');

      if (!token) {
        setIsLoggedIn(false);
        setMandatoryReview(null);
        setCurrentUserId(null);
        return;
      }

      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1]));
        setCurrentUserId(payload.userId);
      }

      const resDashboard = await fetch('https://mosstall-desa-production.up.railway.app/api/dashboard', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (resDashboard.status === 401 || resDashboard.status === 403) {
        handleLogout();
        return;
      }

      setIsLoggedIn(true);

      if (resDashboard.ok) {
        let totalPending = 0;
        const data = await resDashboard.json();

        totalPending += (data.pendingQuestions?.length || 0) + (data.answersReceived?.length || 0);

        if (data.pendingReviews && data.pendingReviews.length > 0) {
          setMandatoryReview(data.pendingReviews[0]);
        } else {
          setMandatoryReview(null);
        }

        const resChats = await fetch('https://mosstall-desa-production.up.railway.app/api/chats', {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (resChats.ok) {
          const chats = await resChats.json();
          const unreadMessages = chats.reduce((acc: number, chat: any) => acc + (chat._count?.messages || 0), 0);
          totalPending += unreadMessages;
        }
        setHasNotifications(totalPending > 0);
      }
    } catch (e) {
      console.error("Error crítico de sesión", e);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    checkGlobalStatus();
    setIsMenuOpen(false);
    setIsPublishMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
      if (publishMenuRef.current && !publishMenuRef.current.contains(event.target as Node)) {
        setIsPublishMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      {mandatoryReview && <MandatoryReviewModal />}

      <nav className="w-full bg-white shadow-sm border-b border-slate-200/80 sticky top-0 z-[999]">
        <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
          <div className="flex justify-between items-center h-14">

            <Link href="/" className="flex items-center gap-2.5 hover:opacity-85 transition-opacity shrink-0">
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

            <div className="flex items-center gap-4">
              {!isChecking && (
                <>
                  {isLoggedIn ? (
                    <div className="flex items-center gap-3">
                      {/* Menú Desplegable de Publicación */}
                      <div className="relative hidden sm:block" ref={publishMenuRef}>
                        <button
                          onClick={() => setIsPublishMenuOpen(!isPublishMenuOpen)}
                          className="flex items-center gap-1.5 bg-[#1a237e] hover:bg-[#121858] text-white px-4 py-1.5 rounded-full font-bold text-xs shadow-sm transition-all active:scale-95"
                        >
                          <span className="text-base leading-none">+</span> Publicar
                        </button>

                        {isPublishMenuOpen && (
                          <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden py-1.5 animate-in fade-in zoom-in-95 duration-150 origin-top-right z-[1000]">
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

                      {/* Menú de Usuario */}
                      <div className="relative" ref={menuRef}>
                        <button
                          onClick={() => setIsMenuOpen(!isMenuOpen)}
                          className="flex items-center gap-2 focus:outline-none group"
                        >
                          <div className="relative h-9 w-9 rounded-full bg-slate-100 border border-slate-200 group-hover:border-[#1a237e]/40 transition-colors flex items-center justify-center overflow-hidden">
                            <span className="text-base">👤</span>
                            {hasNotifications && (
                              <span className="absolute top-0 right-0 block h-2.5 w-2.5 rounded-full bg-[#d50000] ring-2 ring-white animate-pulse"></span>
                            )}
                          </div>
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden py-1.5 animate-in fade-in zoom-in-95 duration-150 origin-top-right z-[1000]">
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
                                ✏️ Editar Perfil
                              </Link>
                            </div>

                            <div className="border-t border-slate-100 py-1 mt-1">
                              <button
                                onClick={handleLogout}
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
                    <div className="flex items-center gap-2.5">
                      <Link
                        href="/login"
                        className="text-xs sm:text-sm font-bold text-slate-600 hover:text-[#1a237e] transition-colors px-3 py-1.5"
                      >
                        Iniciar Sesión
                      </Link>
                      <Link
                        href="/register"
                        className="text-xs sm:text-sm font-bold bg-[#1a237e] hover:bg-[#121858] text-white px-4 py-1.5 rounded-full shadow-sm transition-all active:scale-95"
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
      </nav>
    </>
  );
}