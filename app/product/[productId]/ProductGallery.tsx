// src/app/product/[productId]/ProductGallery.tsx
"use client";

import { useState } from 'react';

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

  const hasMultipleImages = images && images.length > 1;

  const handleNextImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!images.length || !selectedImage) return;
    const currentIndex = images.indexOf(selectedImage);
    const nextIndex = (currentIndex + 1) % images.length;
    onSelectImage(images[nextIndex]);
  };

  const handlePrevImage = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!images.length || !selectedImage) return;
    const currentIndex = images.indexOf(selectedImage);
    const prevIndex = (currentIndex - 1 + images.length) % images.length;
    onSelectImage(images[prevIndex]);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setCursorPos({ x, y });
  };

  return (
    <div className="lg:col-span-6 space-y-3">
      <div
        className="relative w-full h-[300px] sm:h-[360px] lg:h-[395px] rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden group cursor-crosshair flex items-center justify-center"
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
              className="w-full h-full object-contain bg-white p-2"
            />

            {/* Zoom Flotante */}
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
                  onClick={handlePrevImage}
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/35 hover:bg-[#1a237e] text-white w-9 h-9 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm shadow-md"
                >
                  ❮
                </button>
                <button
                  onClick={handleNextImage}
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/35 hover:bg-[#1a237e] text-white w-9 h-9 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm shadow-md"
                >
                  ❯
                </button>
              </>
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

      {/* Miniaturas Compactas */}
      {hasMultipleImages && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
          {images.map((img, idx) => (
            <button
              key={idx}
              onClick={() => onSelectImage(img)}
              className={`relative w-14 h-14 rounded-lg overflow-hidden border-2 transition-all shrink-0 bg-white ${
                selectedImage === img
                  ? 'border-[#1a237e] shadow-sm'
                  : 'border-slate-200 opacity-65 hover:opacity-100'
              }`}
            >
              <img src={img} alt="Miniatura" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {isModalOpen && selectedImage && (
        <div
          className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/90 backdrop-blur-sm"
          onClick={() => setIsModalOpen(false)}
        >
          <button className="absolute top-6 right-6 text-white text-4xl hover:text-slate-300 z-[1200] leading-none">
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