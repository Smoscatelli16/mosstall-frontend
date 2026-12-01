// app/product/[productId]/ProductGallery.tsx
"use client";

import { useRef, useState } from 'react';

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

  const safeImages = Array.isArray(images) ? images : [];
  const hasMultipleImages = safeImages.length > 1;
  const activeIndex =
    selectedImage && safeImages.indexOf(selectedImage) >= 0 ? safeImages.indexOf(selectedImage) : 0;

  const handleNextImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!safeImages.length) return;
    const nextIndex = (activeIndex + 1) % safeImages.length;
    onSelectImage(safeImages[nextIndex]);
  };

  const handlePrevImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!safeImages.length) return;
    const prevIndex = (activeIndex - 1 + safeImages.length) % safeImages.length;
    onSelectImage(safeImages[prevIndex]);
  };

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

            {/* Píldora flotante discreta con posición actual sobre total (ej. 1/6) */}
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
        onClick={() => selectedImage && setIsModalOpen(true)}
      >
        {selectedImage ? (
          <>
            <img
              src={selectedImage}
              alt={title}
              className="w-full h-full object-contain bg-white p-3"
            />

            {/* Zoom Flotante en Desktop */}
            {isHovering && (
              <div
                className="hidden lg:block absolute left-[104%] top-0 w-[115%] h-full bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden pointer-events-none"
                style={{
                  backgroundImage: `url(${selectedImage})`,
                  backgroundPosition: `${cursorPos.x}% ${cursorPos.y}%`,
                  backgroundSize: '200%',
                  backgroundColor: 'white',
                }}
              />
            )}

            {/* Controles Slider */}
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

      {/* Miniaturas Compactas — Exclusivas de Escritorio (hidden md:flex) */}
      {hasMultipleImages && (
        <div className="hidden md:flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
          {safeImages.map((img, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectImage(img)}
              className={`relative w-14 h-14 rounded-lg overflow-hidden border-2 transition-all shrink-0 bg-white ${
                selectedImage === img
                  ? 'border-[#1a237e] shadow-sm'
                  : 'border-slate-200 opacity-65 hover:opacity-100'
              }`}
            >
              <img src={img} alt={`Miniatura ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Pantalla Completa */}
      {isModalOpen && selectedImage && (
        <div
          className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <button
            type="button"
            onClick={() => setIsModalOpen(false)}
            aria-label="Cerrar zoom"
            className="absolute top-5 right-5 text-white text-4xl hover:text-slate-300 z-[1200] leading-none"
          >
            &times;
          </button>
          <img
            src={selectedImage}
            alt="Zoom"
            className="max-w-[92vw] max-h-[92vh] object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}