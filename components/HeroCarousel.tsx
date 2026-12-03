// components/HeroCarousel.tsx
"use client";

import React, { useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { banners } from '../config/banners';

const BLOCKED_BANNER_PATHS = ['/se-busca', '/mercado-inverso'];

const resolveSafeBannerHref = (
  rawUrl?: string | null
): { href: string; external: boolean } | null => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '#') return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return null;
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return null;
    const pathOnly = trimmed.split('?')[0].split('#')[0].toLowerCase();
    if (BLOCKED_BANNER_PATHS.includes(pathOnly)) return null;
    return { href: trimmed, external: false };
  }

  if (/^https?:\/\/.+/i.test(trimmed)) {
    return { href: trimmed, external: true };
  }

  return null;
};

export default function HeroCarousel() {
  const activeAds = useMemo(() => banners.filter((ad) => ad.active), []);
  const hasMultipleSlides = activeAds.length > 1;

  const autoplayPlugin = useRef(
    Autoplay({ delay: 5000, stopOnInteraction: false })
  );

  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: hasMultipleSlides, align: 'center' },
    hasMultipleSlides ? [autoplayPlugin.current] : []
  );

  const scrollPrev = useCallback(() => {
    if (emblaApi) {
      emblaApi.scrollPrev();
      autoplayPlugin.current.reset();
    }
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) {
      emblaApi.scrollNext();
      autoplayPlugin.current.reset();
    }
  }, [emblaApi]);

  if (activeAds.length === 0) return null;

  return (
    <section
      aria-label="Destacados de Mission Vende"
      className="w-full relative group leading-none bg-[#1a237e] m-0 p-0"
    >
      {/* Viewport de Embla sin margen inferior ni franja blanca */}
      <div className="overflow-hidden w-full bg-[#1a237e]" ref={emblaRef}>
        <div className="flex touch-pan-y">
          {activeAds.map((ad, index) => {
            const safeLink = resolveSafeBannerHref(ad.linkUrl);

            const mediaContent = (
              <picture className="w-full block leading-none">
                <source media="(min-width: 768px)" srcSet={ad.imageUrlDesktop} />
                <img
                  src={ad.imageUrlMobile}
                  alt={ad.altText}
                  className="block w-full h-auto md:h-[300px] lg:h-[380px] xl:h-[420px] object-cover object-center"
                  fetchPriority={index === 0 ? 'high' : 'auto'}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                />
              </picture>
            );

            return (
              <div key={ad.id} className="flex-[0_0_100%] min-w-0 relative">
                {safeLink ? (
                  safeLink.external ? (
                    <a
                      href={safeLink.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full cursor-pointer"
                    >
                      {mediaContent}
                    </a>
                  ) : (
                    <Link href={safeLink.href} className="block w-full cursor-pointer">
                      {mediaContent}
                    </Link>
                  )
                ) : (
                  <div className="block w-full cursor-default">{mediaContent}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Controles manuales solo cuando hay más de 1 banner */}
      {hasMultipleSlides && (
        <>
          <button
            type="button"
            onClick={scrollPrev}
            className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white text-[#1a237e] p-2.5 rounded-full shadow-lg transition-all z-10 focus:outline-none hover:scale-105 active:scale-95"
            aria-label="Anuncio Anterior"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.5}
              stroke="currentColor"
              className="w-5 h-5 md:w-6 md:h-6"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
          </button>

          <button
            type="button"
            onClick={scrollNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white text-[#1a237e] p-2.5 rounded-full shadow-lg transition-all z-10 focus:outline-none hover:scale-105 active:scale-95"
            aria-label="Anuncio Siguiente"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.5}
              stroke="currentColor"
              className="w-5 h-5 md:w-6 md:h-6"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        </>
      )}
    </section>
  );
}