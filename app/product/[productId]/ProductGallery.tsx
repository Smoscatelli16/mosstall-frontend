// app/product/[productId]/ProductGallery.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from 'react';

interface ProductGalleryProps {
  images: string[];
  title: string;
  selectedImage: string | null;
  onSelectImage: (img: string) => void;
}

export default function ProductGallery({
  images,
  title,
  selectedImage,
  onSelectImage,
}: ProductGalleryProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 50, y: 50 });
  const mobileCarouselRef = useRef<HTMLDivElement>(null);
  const lightboxTouchStartX = useRef<number | null>(null);

  const safeImages = Array.isArray(images) ? images : [];
  const hasMultipleImages = safeImages.length > 1;
  const activeIndex =
    selectedImage && safeImages.indexOf(selectedImage) >= 0 ? safeImages.indexOf(selectedImage) : 0;

  // Sincroniza el carrusel móvil cuando se cierra el Lightbox en otro índice
  useEffect(() => {
    if (!isModalOpen && mobileCarouselRef.current && safeImages.length > 0) {
      const el = mobileCarouselRef.current;
      el.scrollTo({ left: activeIndex * el.clientWidth, behavior: 'auto' });
    }
  }, [isModalOpen, activeIndex, safeImages.length]);

  const handleNextImage = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!safeImages.length) return;
      const nextIndex = (activeIndex + 1) % safeImages.length;
      onSelectImage(safeImages[nextIndex]);
    },
    [safeImages, activeIndex, onSelectImage]
  );

  const handlePrevImage = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!safeImages.length) return;
      const prevIndex = (activeIndex - 1 + safeImages.length) % safeImages.length;
      onSelectImage(safeImages[prevIndex]);
    },
    [safeImages, activeIndex, onSelectImage]
  );

  // Soporte de teclado en el Lightbox (ArrowLeft, ArrowRight, Escape)
  useEffect(() => {
    if (!isModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModalOpen(false);
      } else if (e.key === 'ArrowRight' && hasMultipleImages) {
        handleNextImage();
      } else if (e.key === 'ArrowLeft' && hasMultipleImages) {
        handlePrevImage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, hasMultipleImages, handleNextImage, handlePrevImage]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setCursorPos({ x, y });
  };

  const handleMobileScroll = () => {
    const el = mobileCarouselRef.current;
    if (!el || !safeImages.length) return;
    const slideWidth = el.clientWidth;
    if (slideWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / slideWidth);
    const boundedIdx = Math.max(0, Math.min(safeImages.length - 1, idx));
    if (safeImages[boundedIdx] && safeImages[boundedIdx] !== selectedImage) {
      onSelectImage(safeImages[boundedIdx]);
    }
  };

  const handleLightboxTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1) {
      lightboxTouchStartX.current = e.touches[0].clientX;
    }
  };

  const handleLightboxTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lightboxTouchStartX.current === null || !hasMultipleImages) return;
    const deltaX = e.changedTouches[0].clientX - lightboxTouchStartX.current;
    lightboxTouchStartX.current = null;
    if (Math.abs(deltaX) < 40) return;
    if (deltaX < 0) {
      handleNextImage();
    } else {
      handlePrevImage();
    }
  };

  const activeModalImage = safeImages[activeIndex] || selectedImage;

  return (
    <div className="lg:col-span-6 space-y-3">
      {/* VISTA MÓVIL (< 768px): Carrusel táctil horizontal (Swipe + Snap) + píldora flotante 1/6 */}
      <div className="md:hidden relative w-full h-[320px] sm:h-[360px] rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {safeImages.length > 0 ? (
          <>
            <div
              ref={mobileCarouselRef}
              onScroll={handleMobileScroll}
              className="flex w-full h-full overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-hide"
            >
              {safeImages.map((img, idx) => (
                <div
                  key={`${img}-${idx}`}
                  onClick={() => {
                    onSelectImage(img);
                    setIsModalOpen(true);
                  }}
                  className="w-full h-full shrink-0 snap-center flex items-center justify-center bg-white p-2 cursor-zoom-in"
                >
                  <img
                    src={img}
                    alt={`${title} - Foto ${idx + 1}`}
                    className="w-full h-full object-contain select-none"
                  />
                </div>
              ))}
            </div>

            <div className="absolute bottom-3 right-3 bg-slate-900/75 backdrop-blur-xs text-white text-xs font-black px-3 py-1 rounded-full shadow-sm pointer-events-none tracking-wide">
              {activeIndex + 1}/{safeImages.length}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-slate-400 flex-col gap-2 bg-slate-50 w-full">
            <span className="text-4xl opacity-50">📷</span>
            <span className="font-medium text-sm">Sin Imagen</span>
          </div>
        )}
      </div>

      {/* VISTA ESCRITORIO (>= 768px): Visor principal con lupa + flechas + miniaturas */}
      <div
        className="hidden md:flex relative w-full h-[380px] lg:h-[420px] rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden group cursor-crosshair items-center justify-center"
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        onMouseMove={handleMouseMove}
        onClick={() => activeModalImage && setIsModalOpen(true)}
      >
        {activeModalImage ? (
          <>
            <img
              src={activeModalImage}
              alt={title}
              className="w-full h-full object-contain bg-white p-3"
            />

            {/* Zoom Flotante en Desktop */}
            {isHovering && (
              <div
                className="hidden lg:block absolute left-[104%] top-0 w-[115%] h-full bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden pointer-events-none"
                style={{
                  backgroundImage: `url(${activeModalImage})`,
                  backgroundPosition: `${cursorPos.x}% ${cursorPos.y}%`,
                  backgroundSize: '200%',
                  backgroundColor: 'white',
                }}
              />
            )}

            {hasMultipleImages && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImage}
                  aria-label="Imagen anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/35 hover:bg-[#1a237e] text-white w-9 h-9 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm shadow-md"
                >
                  ❮
                </button>
                <button
                  type="button"
                  onClick={handleNextImage}
                  aria-label="Imagen siguiente"
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/35 hover:bg-[#1a237e] text-white w-9 h-9 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm shadow-md"
                >
                  ❯
                </button>
              </>
            )}

            {hasMultipleImages && (
              <div className="absolute bottom-3 left-3 bg-slate-900/70 backdrop-blur-xs px-2.5 py-1 rounded-full text-[11px] font-bold text-white">
                {activeIndex + 1}/{safeImages.length}
              </div>
            )}

            <div className="absolute bottom-3 right-3 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full text-[11px] font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity">
              Clic para ampliar
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-slate-400 flex-col gap-2 bg-slate-50 w-full">
            <span className="text-4xl opacity-50">📷</span>
            <span className="font-medium text-sm">Sin Imagen</span>
          </div>
        )}
      </div>

      {/* Miniaturas Compactas — Exclusivas de Escritorio */}
      {hasMultipleImages && (
        <div className="hidden md:flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
          {safeImages.map((img, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectImage(img)}
              className={`relative w-14 h-14 rounded-lg overflow-hidden border-2 transition-all shrink-0 bg-white ${
                activeModalImage === img
                  ? 'border-[#1a237e] shadow-sm'
                  : 'border-slate-200 opacity-65 hover:opacity-100'
              }`}
            >
              <img src={img} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Pantalla Completa con Navegación Completa (Task 63A.4) */}
      {isModalOpen && activeModalImage && (
        <div
          className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/92 backdrop-blur-sm p-4 select-none"
          onClick={() => setIsModalOpen(false)}
          onTouchStart={handleLightboxTouchStart}
          onTouchEnd={handleLightboxTouchEnd}
        >
          {/* Contador superior izquierdo */}
          {hasMultipleImages && (
            <div className="absolute top-5 left-5 bg-white/15 border border-white/20 backdrop-blur-md text-white text-xs sm:text-sm font-black px-3.5 py-1.5 rounded-full z-[1200]">
              {activeIndex + 1} / {safeImages.length}
            </div>
          )}

          {/* Botón cerrar */}
          <button
            type="button"
            onClick={() => setIsModalOpen(false)}
            aria-label="Cerrar zoom"
            className="absolute top-4 right-5 text-white/90 hover:text-white bg-white/10 hover:bg-white/20 w-10 h-10 rounded-full flex items-center justify-center text-2xl z-[1200] transition-colors"
          >
            &times;
          </button>

          {/* Flecha Anterior */}
          {hasMultipleImages && (
            <button
              type="button"
              onClick={handlePrevImage}
              aria-label="Foto anterior"
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 bg-white/15 hover:bg-[#1a237e] border border-white/25 text-white w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-lg sm:text-xl z-[1200] transition-all shadow-lg active:scale-95"
            >
              ←
            </button>
          )}

          <img
            src={activeModalImage}
            alt={`${title} - Imagen ${activeIndex + 1}`}
            className="max-w-[88vw] max-h-[84vh] object-contain shadow-2xl rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />

          {/* Flecha Siguiente */}
          {hasMultipleImages && (
            <button
              type="button"
              onClick={handleNextImage}
              aria-label="Foto siguiente"
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 bg-white/15 hover:bg-[#1a237e] border border-white/25 text-white w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-lg sm:text-xl z-[1200] transition-all shadow-lg active:scale-95"
            >
              →
            </button>
          )}

          {/* Tira inferior de miniaturas rápidas dentro del Lightbox */}
          {hasMultipleImages && (
            <div
              className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 bg-black/60 border border-white/15 px-3 py-2 rounded-2xl max-w-[90vw] overflow-x-auto scrollbar-hide z-[1200]"
              onClick={(e) => e.stopPropagation()}
            >
              {safeImages.map((img, idx) => (
                <button
                  key={`lb-${idx}`}
                  type="button"
                  onClick={() => onSelectImage(img)}
                  className={`w-11 h-11 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                    idx === activeIndex
                      ? 'border-white scale-105 opacity-100'
                      : 'border-transparent opacity-55 hover:opacity-90'
                  }`}
                >
                  <img src={img} alt={`Vista ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}