// components/ImageOrderUploader.tsx
"use client";

import { useState } from 'react';
import { compressImageToWebP } from '../lib/imageUpload';

const CLOUDINARY_UPLOAD_URL = 'https://api.cloudinary.com/v1_1/dpydplv3x/image/upload';
const CLOUDINARY_PRESET = 'mosstall_uploads';

interface ImageOrderUploaderProps {
  label: string;
  images: string[];
  onChange: (nextImages: string[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
  disabled?: boolean;
}

export default function ImageOrderUploader({
  label,
  images,
  onChange,
  onUploadingChange,
  disabled = false,
}: ImageOrderUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState('');

  const updateUploading = (state: boolean) => {
    setIsUploading(state);
    onUploadingChange?.(state);
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    updateUploading(true);
    setUploadError('');
    const uploadedUrls: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const rawFile = files[i];
      try {
        // Mantiene compresión WebP sin forzar recorte 1:1 para fotos de productos
        let fileToUpload: File = rawFile;
        try {
          fileToUpload = await compressImageToWebP(rawFile, {
            maxSize: 1280,
            squareCrop: false,
            quality: 0.85,
          });
        } catch {
          fileToUpload = rawFile;
        }

        const formData = new FormData();
        formData.append('file', fileToUpload);
        formData.append('upload_preset', CLOUDINARY_PRESET);

        const res = await fetch(CLOUDINARY_UPLOAD_URL, {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) throw new Error('Falló la subida');
        const data = await res.json();
        if (data.secure_url) {
          uploadedUrls.push(data.secure_url as string);
        }
      } catch {
        setUploadError('Algunas imágenes no se pudieron subir. Intentá nuevamente.');
      }
    }

    if (uploadedUrls.length > 0) {
      onChange([...images, ...uploadedUrls]);
    }
    updateUploading(false);
    e.target.value = '';
  };

  const reorderImages = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= images.length ||
      toIndex >= images.length
    ) {
      return;
    }
    const next = [...images];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onChange(next);
  };

  const setAsCover = (index: number) => {
    if (index <= 0 || index >= images.length) return;
    reorderImages(index, 0);
  };

  const removeImage = (index: number) => {
    onChange(images.filter((_, idx) => idx !== index));
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <label className="block text-sm font-bold text-gray-700 uppercase tracking-wide">
          {label}
        </label>
        {images.length > 1 && (
          <span className="text-[11px] font-semibold text-slate-500">
            Arrastrá o usá las flechas para ordenar
          </span>
        )}
      </div>

      <div className="flex items-center justify-center w-full">
        <label
          htmlFor="mv-image-order-dropzone"
          className={`flex flex-col items-center justify-center w-full h-36 border-2 border-gray-300 border-dashed rounded-xl cursor-pointer bg-slate-50 hover:bg-gray-100 transition-colors ${
            isUploading || disabled ? 'opacity-50 cursor-wait' : ''
          }`}
        >
          <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
            {isUploading ? (
              <p className="text-sm font-bold text-[#1a237e] animate-pulse">
                Optimizando y subiendo imágenes...
              </p>
            ) : (
              <>
                <svg
                  className="w-10 h-10 mb-2.5 text-gray-400"
                  aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 20 16"
                >
                  <path
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"
                  />
                </svg>
                <p className="text-sm text-gray-600">
                  <span className="font-bold">Tocá o hacé clic para subir fotos</span>
                </p>
                <p className="text-xs text-gray-400 font-medium mt-1">
                  JPG, PNG o WebP · La primera foto será la Portada
                </p>
              </>
            )}
          </div>
          <input
            id="mv-image-order-dropzone"
            type="file"
            className="hidden"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFilesSelected}
            disabled={isUploading || disabled}
          />
        </label>
      </div>

      {uploadError && (
        <p className="mt-2 text-xs font-bold text-[#d50000]">{uploadError}</p>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mt-4">
          {images.map((url, index) => {
            const isCover = index === 0;
            const isDragTarget = dragOverIndex === index && draggedIndex !== index;

            return (
              <div
                key={`${url}-${index}`}
                draggable={!disabled}
                onDragStart={() => setDraggedIndex(index)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverIndex !== index) setDragOverIndex(index);
                }}
                onDragLeave={() => {
                  if (dragOverIndex === index) setDragOverIndex(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedIndex !== null) {
                    reorderImages(draggedIndex, index);
                  }
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                }}
                className={`rounded-xl border-2 bg-white overflow-hidden shadow-sm transition-all flex flex-col ${
                  isCover
                    ? 'border-[#1a237e] ring-2 ring-[#1a237e]/20'
                    : isDragTarget
                      ? 'border-indigo-400 scale-[1.02]'
                      : 'border-slate-200'
                } ${draggedIndex === index ? 'opacity-60' : 'opacity-100'}`}
              >
                <div className="relative aspect-square bg-slate-100 cursor-grab active:cursor-grabbing overflow-hidden">
                  <img
                    src={url}
                    alt={`Foto ${index + 1}`}
                    className="w-full h-full object-cover select-none"
                  />

                  {isCover ? (
                    <span className="absolute top-1.5 left-1.5 bg-[#1a237e] text-white text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md shadow-sm">
                      ★ Portada
                    </span>
                  ) : (
                    <span className="absolute top-1.5 left-1.5 bg-black/60 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                      #{index + 1}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    aria-label="Eliminar foto"
                    title="Eliminar foto"
                    className="absolute top-1.5 right-1.5 bg-white/95 border border-slate-200 text-[#d50000] h-6 w-6 flex items-center justify-center rounded-full text-xs font-black shadow-sm hover:bg-red-50 transition-colors"
                  >
                    ✕
                  </button>
                </div>

                {/* Controles explícitos Mobile-First + Desktop */}
                <div className="p-1.5 bg-slate-50 border-t border-slate-100 space-y-1">
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => reorderImages(index, index - 1)}
                      disabled={index === 0 || disabled}
                      title="Mover a la izquierda"
                      className="py-1 rounded-lg bg-white border border-slate-200 text-xs font-black text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onClick={() => reorderImages(index, index + 1)}
                      disabled={index === images.length - 1 || disabled}
                      title="Mover a la derecha"
                      className="py-1 rounded-lg bg-white border border-slate-200 text-xs font-black text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      →
                    </button>
                  </div>

                  {!isCover && (
                    <button
                      type="button"
                      onClick={() => setAsCover(index)}
                      disabled={disabled}
                      className="w-full py-1 rounded-lg bg-indigo-50 hover:bg-[#1a237e] text-[#1a237e] hover:text-white text-[11px] font-bold transition-colors"
                    >
                      Usar como portada
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}