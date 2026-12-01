// components/store/KycBiometricStep.tsx
"use client";

import { useEffect, useRef, useState } from 'react';
import { useToast } from '../ui/ToastProvider';
import { CreateStoreFieldErrors } from './types';

interface KycBiometricStepProps {
  cuil: string;
  onCuilChange: (val: string) => void;
  dniFront: File | null;
  onDniFrontChange: (file: File | null) => void;
  dniBack: File | null;
  onDniBackChange: (file: File | null) => void;
  selfie: File | null;
  onSelfieChange: (file: File | null) => void;
  errors: Pick<CreateStoreFieldErrors, 'cuil' | 'dniFront' | 'selfie'>;
  onClearError: (field: 'cuil' | 'dniFront' | 'selfie') => void;
}

export default function KycBiometricStep({
  cuil,
  onCuilChange,
  dniFront,
  onDniFrontChange,
  dniBack,
  onDniBackChange,
  selfie,
  onSelfieChange,
  errors,
  onClearError,
}: KycBiometricStepProps) {
  const { toast } = useToast();

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraState, setCameraState] = useState<{
    isOpen: boolean;
    target: 'dniFront' | 'dniBack' | 'selfie' | null;
  }>({
    isOpen: false,
    target: null,
  });

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setCameraState({ isOpen: false, target: null });
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async (target: 'dniFront' | 'dniBack' | 'selfie') => {
    setCameraState({ isOpen: true, target });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: target === 'selfie' ? 'user' : 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraState({ isOpen: false, target: null });
      toast.warning(
        'No pudimos abrir la cámara del dispositivo. Podés subir una foto desde tu galería usando el botón "📁 Archivo".'
      );
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current && cameraState.target) {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (cameraState.target === 'selfie') {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              const file = new File([blob], `${cameraState.target}_${Date.now()}.jpg`, {
                type: 'image/jpeg',
              });

              if (cameraState.target === 'dniFront') {
                onDniFrontChange(file);
                onClearError('dniFront');
              } else if (cameraState.target === 'dniBack') {
                onDniBackChange(file);
              } else if (cameraState.target === 'selfie') {
                onSelfieChange(file);
                onClearError('selfie');
              }

              stopCamera();
              toast.success('Captura guardada correctamente.');
            }
          },
          'image/jpeg',
          0.9
        );
      }
    }
  };

  return (
    <>
      <div className="space-y-4 pt-4 border-t border-slate-200">
        <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4">
          <h3 className="text-xs font-black text-[#1a237e] uppercase tracking-wider flex items-center gap-1.5">
            <span>🛡️</span> Verificación de Identidad del Titular (Única vez)
          </h3>
          <p className="text-xs text-slate-600 font-medium mt-1 leading-relaxed">
            Por seguridad del Fideicomiso Mission Vende, validamos tu identidad una sola vez al
            abrir tu primera tienda. Si tu cámara falla o hay poca luz, igual podés adjuntar las
            fotos y nuestro equipo las revisará manualmente.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="kyc-cuil" className="block text-xs font-bold text-slate-700 mb-1.5">
            DNI o CUIT / CUIL del titular (sin puntos ni guiones) *
          </label>
          <input
            id="kyc-cuil"
            type="text"
            inputMode="numeric"
            maxLength={11}
            value={cuil}
            onChange={(e) => {
              onCuilChange(e.target.value.replace(/\D/g, ''));
              onClearError('cuil');
            }}
            placeholder="Ej: 40123456 o 20401234567"
            className={`w-full rounded-xl border bg-slate-50 p-3 text-sm text-slate-900 font-bold outline-none ${
              errors.cuil ? 'border-[#d50000]' : 'border-slate-200 focus:border-[#1a237e]'
            }`}
          />
          {errors.cuil && <p className="text-xs font-bold text-[#d50000]">{errors.cuil}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Frente DNI */}
          <div
            className={`flex flex-col justify-between border-2 border-dashed rounded-2xl p-3.5 bg-slate-50 ${
              errors.dniFront ? 'border-[#d50000]' : 'border-indigo-200'
            }`}
          >
            <div className="text-center mb-2.5">
              <span className="text-2xl block mb-1">🪪</span>
              <span className="text-xs font-black text-slate-800 block">
                Foto del DNI (Frente) *
              </span>
              <span
                className={`text-[11px] font-bold mt-0.5 block ${
                  dniFront ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {dniFront ? `✓ ${dniFront.name.slice(0, 20)}` : 'Pendiente de carga'}
              </span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => void startCamera('dniFront')}
                className="flex-1 bg-[#1a237e] hover:bg-[#121858] text-white text-[11px] font-bold py-2 rounded-lg transition-colors"
              >
                📸 Cámara
              </button>
              <label className="flex-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold py-2 rounded-lg text-center cursor-pointer transition-colors">
                📁 Archivo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    onDniFrontChange(f);
                    if (f) onClearError('dniFront');
                  }}
                />
              </label>
            </div>
            {errors.dniFront && (
              <p className="text-[11px] font-bold text-[#d50000] mt-1.5 text-center">
                {errors.dniFront}
              </p>
            )}
          </div>

          {/* Dorso DNI (Opcional) */}
          <div className="flex flex-col justify-between border-2 border-dashed border-slate-200 rounded-2xl p-3.5 bg-slate-50">
            <div className="text-center mb-2.5">
              <span className="text-2xl block mb-1">🪪</span>
              <span className="text-xs font-black text-slate-800 block">
                Foto del DNI (Dorso · Opcional)
              </span>
              <span
                className={`text-[11px] font-bold mt-0.5 block ${
                  dniBack ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {dniBack ? `✓ ${dniBack.name.slice(0, 20)}` : 'Opcional'}
              </span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => void startCamera('dniBack')}
                className="flex-1 bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold py-2 rounded-lg transition-colors"
              >
                📸 Cámara
              </button>
              <label className="flex-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold py-2 rounded-lg text-center cursor-pointer transition-colors">
                📁 Archivo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => onDniBackChange(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Selfie del Titular */}
        <div
          className={`border-2 border-dashed rounded-2xl p-4 bg-slate-50 ${
            errors.selfie ? 'border-[#d50000]' : 'border-indigo-300'
          }`}
        >
          <div className="text-center mb-3">
            <span className="text-2xl block mb-1">🤳</span>
            <span className="text-xs font-black text-slate-800 block">
              Foto del Rostro (Selfie del Titular) *
            </span>
            <span
              className={`text-[11px] font-bold mt-0.5 block ${
                selfie ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {selfie
                ? `✓ Selfie lista (${selfie.name.slice(0, 22)})`
                : 'Tomate una selfie frontal o subí una foto clara de tu rostro'}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void startCamera('selfie')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition-colors ${
                selfie ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-[#1a237e] hover:bg-[#121858]'
              }`}
            >
              {selfie ? '📸 Repetir Selfie' : '📸 Tomar Selfie'}
            </button>
            <label className="flex-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold py-2.5 rounded-xl text-center cursor-pointer transition-colors">
              📁 Subir Foto
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  onSelfieChange(f);
                  if (f) onClearError('selfie');
                }}
              />
            </label>
          </div>
          {errors.selfie && (
            <p className="text-[11px] font-bold text-[#d50000] mt-2 text-center">{errors.selfie}</p>
          )}
        </div>
      </div>

      {/* Visor de Cámara WebRTC */}
      {cameraState.isOpen && (
        <div className="fixed inset-0 z-9999 flex flex-col bg-black/95 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full p-4 flex justify-between items-center text-white z-10 bg-gradient-to-b from-black/80 to-transparent">
            <span className="font-black text-lg">Mission Vende KYC</span>
            <button
              type="button"
              onClick={stopCamera}
              className="text-white bg-white/20 hover:bg-white/30 rounded-full w-10 h-10 flex items-center justify-center transition-colors"
            >
              ✕
            </button>
          </div>

          <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${cameraState.target === 'selfie' ? 'scale-x-[-1]' : ''}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
              {cameraState.target === 'selfie' ? (
                <div className="relative w-full max-w-sm aspect-[3/4] border-[6px] border-indigo-500 border-dashed rounded-[50%] shadow-[0_0_0_9999px_rgba(0,0,0,0.7)] flex flex-col items-center justify-center">
                  <span className="absolute -top-10 text-white font-bold text-sm bg-black/60 px-4 py-1 rounded-full text-center">
                    Encuadrá tu rostro sin lentes ni accesorios
                  </span>
                </div>
              ) : (
                <div className="relative w-full max-w-md aspect-[85/54] border-4 border-indigo-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.8)] flex items-center justify-center">
                  <span className="absolute -top-10 text-white font-bold text-sm bg-black/60 px-4 py-1 rounded-full text-center">
                    Ubicá el DNI claro y legible dentro del marco
                  </span>
                  <div className="w-16 h-16 border-t-4 border-l-4 border-white absolute top-0 left-0 -mt-1 -ml-1" />
                  <div className="w-16 h-16 border-t-4 border-r-4 border-white absolute top-0 right-0 -mt-1 -mr-1" />
                  <div className="w-16 h-16 border-b-4 border-l-4 border-white absolute bottom-0 left-0 -mb-1 -ml-1" />
                  <div className="w-16 h-16 border-b-4 border-r-4 border-white absolute bottom-0 right-0 -mb-1 -mr-1" />
                </div>
              )}
            </div>
          </div>

          <div className="w-full p-6 pb-10 flex justify-center bg-gradient-to-t from-black to-transparent z-10">
            <button
              type="button"
              onClick={capturePhoto}
              className="w-20 h-20 bg-white/20 rounded-full border-4 border-white flex items-center justify-center hover:bg-white/40 active:scale-95 transition-all shadow-[0_0_20px_rgba(255,255,255,0.3)]"
            >
              <div className="w-14 h-14 bg-white rounded-full" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}