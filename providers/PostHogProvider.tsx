// providers/PostHogProvider.tsx
'use client';

import posthog from 'posthog-js';
import { PostHogProvider as PHProvider } from 'posthog-js/react';
import { useEffect, Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { scheduleCanvasFingerprint } from '../utils/fingerprint';

// Inicialización segura solo en el lado del cliente
if (typeof window !== 'undefined') {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY as string, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
    persistence: 'localStorage', // Cumplimiento Task 55.1
    capture_pageview: false, // Se gestiona manualmente por el router de Next.js
    capture_pageleave: true,
    autocapture: {
      dom_event_allowlist: ['click'],
      element_allowlist: ['button', 'a', 'input', 'select', 'textarea'],
    }, // Autocapture selectivo para evitar ruido y sobrecarga (Task 56.2)
    rageclick: true, // Detección de clics repetitivos por frustración (Task 56.2)
    capture_dead_clicks: true, // Detección de clics en elementos sin respuesta (Task 56.2)
    disable_session_recording: true, // Prioridad al rendimiento y privacidad
  });
}

function PostHogPageViews() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (pathname && typeof window !== 'undefined') {
      let url = window.origin + pathname;
      if (searchParams && searchParams.toString()) {
        url = url + `?${searchParams.toString()}`;
      }
      posthog.capture('$pageview', {$current_url: url,
      });
    }
  }, [pathname, searchParams]);

  return null;
}

export default function PostHogProvider({ children }: { children: React.ReactNode }) {
  // Task 57.1: Registro diferido de huella de hardware sin afectar el TTI
  useEffect(() => {
    return scheduleCanvasFingerprint((hash) => {
      posthog.register({ $device_fingerprint: hash });
    });
  }, []);

  return (
    <PHProvider client={posthog}>
      <Suspense fallback={null}>
        <PostHogPageViews />
      </Suspense>
      {children}
    </PHProvider>
  );
}