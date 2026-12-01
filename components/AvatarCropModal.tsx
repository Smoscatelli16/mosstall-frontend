// components/AvatarCropModal.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { ManualCropRegion } from '../lib/imageUpload';

interface AvatarCropModalProps {
  file: File | null;
  isUploading?: boolean;
  onCancel: () => void;
  onConfirm: (file: File, cropRegion: ManualCropRegion) => Promise<void> | void;
}

const VIEWPORT_SIZE = 280;

export default function AvatarCropModal({
  file,
  isUploading = false,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStartRef = useRef<{ pointerX: number; pointerY: number; origX: number; origY: number } | null>(
    null
  );

  useEffect(() => {
    if (!file) {
      setImageUrl(null);
      setNaturalSize(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      return;
    }

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    img.onload = () => {
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const baseDimensions = useMemo(() => {
    if (!naturalSize) return { width: VIEWPORT_SIZE, height: VIEWPORT_SIZE, baseScale: 1 };
    const baseScale = Math.max(
      VIEWPORT_SIZE / naturalSize.width,
      VIEWPORT_SIZE / naturalSize.height
    );
    return {
      width: naturalSize.width * baseScale,
      height: naturalSize.height * baseScale,
      baseScale,
    };
  }, [naturalSize]);

  const clampOffset = (nextX: number, nextY: number, targetZoom: number) => {
    const scaledWidth = baseDimensions.width * targetZoom;
    const scaledHeight = baseDimensions.height * targetZoom;
    const maxOffsetX = Math.max(0, (scaledWidth - VIEWPORT_SIZE) / 2);
    const maxOffsetY = Math.max(0, (scaledHeight - VIEWPORT_SIZE) / 2);

    return {
      x: Math.min(maxOffsetX, Math.max(-maxOffsetX, nextX)),
      y: Math.min(maxOffsetY, Math.max(-maxOffsetY, nextY)),
    };
  };

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isUploading) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || isUploading) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    setOffset(clampOffset(dragStartRef.current.origX + dx, dragStartRef.current.origY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragStartRef.current = null;
    }
  };

  const handleConfirmCrop = () => {
    if (!file || !naturalSize) return;

    const effectiveScale = baseDimensions.baseScale * zoom;
    const scaledWidth = naturalSize.width * effectiveScale;
    const scaledHeight = naturalSize.height * effectiveScale;

    const imgLeftInViewport = (VIEWPORT_SIZE - scaledWidth) / 2 + offset.x;
    const imgTopInViewport = (VIEWPORT_SIZE - scaledHeight) / 2 + offset.y;

    const rawSx = -imgLeftInViewport / effectiveScale;
    const rawSy = -imgTopInViewport / effectiveScale;
    const rawSide = VIEWPORT_SIZE / effectiveScale;

    const sSide = Math.min(rawSide, naturalSize.width, naturalSize.height);
    const sx = Math.max(0, Math.min(naturalSize.width - sSide, rawSx));
    const sy = Math.max(0, Math.min(naturalSize.height - sSide, rawSy));

    void onConfirm(file, {
      sx,
      sy,
      sWidth: sSide,
      sHeight: sSide,
    });
  };

  if (!file || !imageUrl) return null;

  return (
    <div className="fixed inset-0 z-10000S flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-slate-900">Encuadrar foto de perfil</h2>
            <p className="text-xs text-slate-500 font-medium">
              Arrastrá la imagen y ajustá el zoom dentro del círculo
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isUploading}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-black text-sm flex items-center justify-center disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <div className="p-6 flex flex-col items-center gap-5">
          {/* Área interactiva de encuadre */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
            className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 select-none touch-none cursor-grab active:cursor-grabbing shadow-inner"
          >
            <img
              src={imageUrl}
              alt="Vista previa de encuadre"
              draggable={false}
              style={{
                width: baseDimensions.width,
                height: baseDimensions.height,
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              }}
              className="absolute left-1/2 top-1/2 max-w-none pointer-events-none select-none"
            />

            {/* Guía circular de recorte */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-full h-full rounded-full border-2 border-white shadow-[0_0_0_9999px_rgba(15,23,42,0.55)]" />
            </div>
          </div>

          {/* Control deslizante de Zoom (1.0x a 3.0x) */}
          <div className="w-full max-w-[280px] space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600">
              <span>Zoom</span>
              <span className="text-[#1a237e] font-black">{zoom.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              disabled={isUploading}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
              className="w-full accent-[#1a237e] cursor-pointer"
            />
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isUploading}
            className="flex-1 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmCrop}
            disabled={isUploading || !naturalSize}
            className="flex-1 py-3 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black text-sm shadow-sm disabled:opacity-50"
          >
            {isUploading ? 'Subiendo...' : 'Aplicar y subir'}
          </button>
        </div>
      </div>
    </div>
  );
}